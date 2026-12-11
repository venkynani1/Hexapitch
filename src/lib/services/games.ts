import { randomInt } from "crypto";
import type { Game, GameSession, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, conflict, forbidden, notFound, unauthorized } from "../errors";
import { hmac, randomToken, safeEqual, shortCode, signJwt, verifyJwt } from "../crypto";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { logEngagement } from "../engagement";
import { grantRewards, evaluateAchievements } from "./gamification";
import { recordParticipation } from "./activities";
import { shuffle } from "../utils";

export const BUILTIN_GAMES = {
  memory: { name: "Memory Matrix", category: "Puzzle", players: [1, 1] },
  reaction: { name: "Reflex Rush", category: "Arcade", players: [1, 1] },
  scramble: { name: "Word Warp", category: "Word", players: [1, 1] },
  logic: { name: "Logic Labyrinth", category: "Puzzle", players: [1, 1] },
  trivia: { name: "Trivia Clash", category: "Multiplayer", players: [2, 30] },
  codebreaker: { name: "Cipher Squad", category: "Co-op", players: [1, 6] },
} as const;
export type BuiltinKey = keyof typeof BUILTIN_GAMES;

const WORDS = [
  "ALGORITHM", "BACKEND", "BROWSER", "CLOUD", "COMPILER", "DATABASE", "DEBUGGER", "DEPLOY", "DOCKER", "ENCRYPT", "FRONTEND", "FUNCTION",
  "GATEWAY", "HEXAWARE", "INTERFACE", "JAVASCRIPT", "KERNEL", "LAMBDA", "MACHINE", "NETWORK", "OBJECT", "PACKAGE", "PYTHON", "QUERY",
  "RECURSION", "SERVER", "SEGUE", "TEMPLATE", "UPLOAD", "VARIABLE", "WEBHOOK", "PIPELINE", "STORAGE", "SPRINT", "AGILE", "COMMIT",
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function scramble(word: string, r: () => number) {
  const a = word.split("");
  for (let tries = 0; tries < 10; tries++) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.join("") !== word) break;
  }
  return a.join("");
}

/** Deterministic logic puzzles: number sequences. */
function logicPuzzles(seed: number) {
  const r = rng(seed);
  const gens = [
    () => { const a = 2 + Math.floor(r() * 9), d = 2 + Math.floor(r() * 7); return { seq: [0, 1, 2, 3, 4].map((i) => a + d * i), next: a + d * 5, rule: "Add a constant" }; },
    () => { const a = 1 + Math.floor(r() * 4), m = 2 + Math.floor(r() * 2); return { seq: [0, 1, 2, 3, 4].map((i) => a * m ** i), next: a * m ** 5, rule: "Multiply by a constant" }; },
    () => { const a = 1 + Math.floor(r() * 5), b = 1 + Math.floor(r() * 5); const s = [a, b]; for (let i = 2; i < 6; i++) s.push(s[i - 1] + s[i - 2]); return { seq: s.slice(0, 5), next: s[5], rule: "Each term is the sum of the previous two" }; },
    () => { const o = Math.floor(r() * 4); return { seq: [1, 2, 3, 4, 5].map((n) => n * n + o), next: 36 + o, rule: "Squares plus an offset" }; },
    () => { const a = 3 + Math.floor(r() * 6); const s = [a]; for (let i = 1; i < 6; i++) s.push(s[i - 1] + i); return { seq: s.slice(0, 5), next: s[5], rule: "Add 1, then 2, then 3…" }; },
    () => { const a = 50 + Math.floor(r() * 50), d = 3 + Math.floor(r() * 6); return { seq: [0, 1, 2, 3, 4].map((i) => a - d * i), next: a - d * 5, rule: "Subtract a constant" }; },
  ];
  const order = shuffle([0, 1, 2, 3, 4, 5], seed);
  return order.map((i) => gens[i]());
}

export function builtinChallenge(key: string, seed: number) {
  const r = rng(seed);
  if (key === "scramble") {
    const words = shuffle(WORDS, seed).slice(0, 8);
    return { words: words.map((w) => scramble(w, r)) };
  }
  if (key === "logic") return { puzzles: logicPuzzles(seed).map((p) => ({ seq: p.seq })) };
  if (key === "memory") return { pairs: 8 };
  if (key === "reaction") return { rounds: 5 };
  return {};
}

/** Issues a single-use play token for a built-in single-player game. */
export async function startBuiltinPlay(game: Game, userId: string, activityId?: string) {
  if (game.integrationMode !== "BUILTIN" || !game.builtinKey) throw badRequest("Not a built-in game");
  const sid = activityId ? (await activitySession(game.id, activityId, userId)).id : null;
  const seed = randomInt(1, 2 ** 31);
  const jti = randomToken(12);
  await prisma.launchToken.create({ data: { jti, gameId: game.id, userId, sessionId: sid, expiresAt: new Date(Date.now() + 30 * 60_000) } });
  const token = signJwt({ jti, gid: game.id, sub: userId, seed, k: game.builtinKey, t0: Date.now(), sid }, 30 * 60);
  return { token, challenge: builtinChallenge(game.builtinKey, seed) };
}

type PlayResult = { score: number; durationMs: number; meta: Record<string, unknown> };

/** Re-computes the score on the server from the raw play data. */
export function scoreBuiltin(key: string, seed: number, t0: number, data: Record<string, unknown>): PlayResult {
  const elapsed = Date.now() - t0;
  if (key === "scramble") {
    const words = shuffle(WORDS, seed).slice(0, 8);
    const answers = (data.answers as string[]) ?? [];
    const correct = words.filter((w, i) => (answers[i] ?? "").toUpperCase().trim() === w).length;
    const timeBonus = Math.max(0, 120_000 - elapsed) / 1000;
    return { score: Math.round(correct * 100 + (correct ? timeBonus * 2 : 0)), durationMs: elapsed, meta: { correct, of: words.length } };
  }
  if (key === "logic") {
    const puzzles = logicPuzzles(seed);
    const answers = (data.answers as number[]) ?? [];
    const correct = puzzles.filter((p, i) => Number(answers[i]) === p.next).length;
    const timeBonus = Math.max(0, 180_000 - elapsed) / 1000;
    return { score: Math.round(correct * 150 + (correct ? timeBonus : 0)), durationMs: elapsed, meta: { correct, of: puzzles.length } };
  }
  if (key === "memory") {
    const moves = Number(data.moves);
    const pairs = 8;
    if (!Number.isInteger(moves) || moves < pairs) throw badRequest("Invalid memory result");
    if (elapsed < pairs * 700) throw badRequest("That was impossibly fast");
    return { score: Math.max(50, Math.round(2000 - (moves - pairs) * 60 - elapsed / 200)), durationMs: elapsed, meta: { moves } };
  }
  if (key === "reaction") {
    const times = ((data.times as number[]) ?? []).map(Number);
    if (times.length !== 5 || times.some((t) => !Number.isFinite(t) || t < 100 || t > 5000)) throw badRequest("Invalid reaction result");
    if (elapsed < times.reduce((a, b) => a + b, 0)) throw badRequest("Invalid timing");
    const avg = times.reduce((a, b) => a + b, 0) / 5;
    return { score: Math.max(0, Math.round(1000 - avg)), durationMs: elapsed, meta: { avgMs: Math.round(avg), times } };
  }
  throw badRequest("Unknown game");
}

export async function submitBuiltinPlay(token: string, userId: string, data: Record<string, unknown>) {
  const p = verifyJwt<{ jti: string; gid: string; sub: string; seed: number; k: string; t0: number; sid?: string | null }>(token);
  if (!p || p.sub !== userId) throw unauthorized("Play session expired — start a new game");
  const used = await prisma.launchToken.updateMany({ where: { jti: p.jti, usedAt: null }, data: { usedAt: new Date() } });
  if (!used.count) throw conflict("This game result was already submitted");
  const result = scoreBuiltin(p.k, p.seed, p.t0, data);
  return recordGameResult({ gameId: p.gid, userId, score: result.score, durationMs: result.durationMs, meta: result.meta, source: "BUILTIN", externalId: `play:${p.jti}`, sessionId: p.sid ?? null });
}

/** Stores a result once (by externalId) and gives capped XP. */
export async function recordGameResult(r: { gameId: string; userId: string; score: number; durationMs?: number; meta?: Record<string, unknown>; source: string; externalId: string; sessionId?: string | null; teamName?: string | null; actorId?: string }) {
  const game = await prisma.game.findUniqueOrThrow({ where: { id: r.gameId } });
  const ins = await prisma.gameResult.createMany({
    data: [{ gameId: r.gameId, userId: r.userId, score: Math.round(r.score), durationMs: r.durationMs, meta: (r.meta ?? undefined) as Prisma.InputJsonValue | undefined, source: r.source, externalId: r.externalId, sessionId: r.sessionId ?? null, teamName: r.teamName ?? null }],
    skipDuplicates: true,
  });
  if (!ins.count) return { duplicate: true, score: r.score };
  await logEngagement(r.userId, "GAME", r.gameId);
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const playsToday = await prisma.gameResult.count({ where: { gameId: r.gameId, userId: r.userId, createdAt: { gte: today } } });
  let xp = 0;
  if (playsToday <= game.dailyRewardCap) {
    xp = game.xpPerPlay;
    await grantRewards({ userId: r.userId, xp, coins: game.coinsPerPlay, reason: `Played ${game.name}`, sourceType: "GAME", sourceId: game.id, key: `game:${game.id}:${r.externalId}`, createdById: r.actorId });
  } else await evaluateAchievements(r.userId);
  if (r.sessionId) {
    const s = await prisma.gameSession.findUnique({ where: { id: r.sessionId } });
    if (s?.activityId) await recordParticipation(s.activityId, r.userId, r.score);
  }
  const best = await prisma.gameResult.aggregate({ where: { gameId: r.gameId, userId: r.userId }, _max: { score: true } });
  return { duplicate: false, score: r.score, xp, personalBest: best._max.score === Math.round(r.score) };
}

/** Finds or creates the game session that links plays to an activity, after checking the candidate may take part. */
export async function activitySession(gameId: string, activityId: string, userId: string) {
  const a = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!a || a.gameId !== gameId) throw badRequest("This game isn't part of that activity");
  if (!["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE"].includes(a.status)) throw badRequest("This event isn't running");
  if (a.registrationRequired) {
    const r = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
    if (r?.status !== "REGISTERED") throw forbidden("Register for this event first");
  }
  const existing = await prisma.gameSession.findFirst({ where: { activityId, gameId } });
  if (existing) return existing;
  return prisma.gameSession.create({ data: { gameId, activityId, code: `A${shortCode(7)}`, status: "RUNNING", startedAt: new Date() } });
}

// ───────────── Integrated (SDK) games ─────────────

export async function issueLaunch(game: Game, userId: string, activityId?: string) {
  if (!game.active) throw badRequest("This game is not available");
  const sessionId = activityId ? (await activitySession(game.id, activityId, userId)).id : undefined;
  if (game.integrationMode === "BUILTIN") throw badRequest("Built-in games are played inside HexaVerse");
  if (!game.url) throw badRequest("Game URL is not configured");
  await logEngagement(userId, "GAME", game.id);
  if (game.integrationMode === "EXTERNAL") return { url: game.url, mode: "EXTERNAL" as const };
  const jti = randomToken(16);
  await prisma.launchToken.create({ data: { jti, gameId: game.id, userId, sessionId, expiresAt: new Date(Date.now() + 10 * 60_000) } });
  const token = signJwt({ typ: "launch", jti, gid: game.id, sid: sessionId ?? null }, 10 * 60);
  const u = new URL(game.url);
  u.searchParams.set("hv_token", token);
  return { url: u.toString(), mode: game.integrationMode as "EMBED" | "INTEGRATED", token };
}

/** Verifies an HMAC-signed server-to-server SDK request and blocks replays. */
export async function verifySignedRequest(headers: Headers, rawBody: string) {
  const slug = headers.get("x-hexaverse-game") ?? "";
  const ts = Number(headers.get("x-hexaverse-timestamp"));
  const nonce = headers.get("x-hexaverse-nonce") ?? "";
  const sig = headers.get("x-hexaverse-signature") ?? "";
  const game = await prisma.game.findUnique({ where: { slug } });
  if (!game || !game.webhookSecret) throw unauthorized("Unknown game or missing secret");
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) throw unauthorized("Stale or missing timestamp");
  if (nonce.length < 8) throw unauthorized("Missing nonce");
  const expected = hmac(game.webhookSecret, `${ts}.${nonce}.${rawBody}`);
  if (!safeEqual(sig, expected)) throw unauthorized("Bad signature");
  const r = await prisma.webhookReceipt.createMany({ data: [{ source: `game:${game.id}`, nonce }], skipDuplicates: true });
  if (!r.count) throw unauthorized("Replay detected");
  return game;
}

export async function exchangeLaunchToken(game: Game, launchToken: string) {
  const p = verifyJwt<{ typ: string; jti: string; gid: string; sid: string | null }>(launchToken);
  if (!p || p.typ !== "launch" || p.gid !== game.id) throw unauthorized("Invalid or expired launch token");
  const lt = await prisma.launchToken.findUnique({ where: { jti: p.jti } });
  if (!lt || lt.usedAt) throw unauthorized("Launch token already used");
  await prisma.launchToken.update({ where: { jti: p.jti }, data: { usedAt: new Date() } });
  const user = await prisma.user.findUniqueOrThrow({ where: { id: lt.userId }, include: { profile: { include: { house: true } } } });
  const playerRef = signJwt({ typ: "player", sub: user.id, gid: game.id, sid: lt.sessionId }, 12 * 3600);
  return {
    playerRef,
    player: {
      displayName: user.profile?.displayName || user.name.split(" ")[0],
      house: user.profile?.house ? { name: user.profile.house.name, color: user.profile.house.color } : null,
      avatar: user.profile?.avatar ?? null,
    },
    sessionId: lt.sessionId,
  };
}

export async function ingestSdkResult(game: Game, body: { playerRef: string; externalId: string; score: number; durationMs?: number; teamName?: string; meta?: Record<string, unknown> }) {
  const p = verifyJwt<{ typ: string; sub: string; gid: string; sid: string | null }>(body.playerRef);
  if (!p || p.typ !== "player" || p.gid !== game.id) throw unauthorized("Invalid playerRef");
  if (!body.externalId || typeof body.score !== "number" || !Number.isFinite(body.score)) throw badRequest("externalId and numeric score are required");
  const max = (game.scoring as { maxScore?: number } | null)?.maxScore;
  if (max != null && body.score > max) throw badRequest(`Score exceeds configured maximum (${max})`);
  return recordGameResult({ gameId: game.id, userId: p.sub, score: body.score, durationMs: body.durationMs, meta: body.meta, source: "WEBHOOK", externalId: `sdk:${body.externalId}`, sessionId: p.sid, teamName: body.teamName });
}

export async function importManualResults(gameId: string, rows: { email: string; score: number; teamName?: string }[], actor: Actor, sessionId?: string) {
  const batch = randomToken(6);
  const out: { email: string; ok: boolean; error?: string }[] = [];
  for (const [i, r] of rows.entries()) {
    const user = await prisma.user.findUnique({ where: { email: r.email.toLowerCase().trim() } });
    if (!user || user.role !== "CANDIDATE") { out.push({ email: r.email, ok: false, error: "No candidate with this email" }); continue; }
    if (!Number.isFinite(r.score)) { out.push({ email: r.email, ok: false, error: "Score is not a number" }); continue; }
    await recordGameResult({ gameId, userId: user.id, score: r.score, source: "MANUAL", externalId: `manual:${batch}:${i}`, teamName: r.teamName, sessionId, actorId: actor.id });
    out.push({ email: r.email, ok: true });
  }
  await audit(actor.id, "game.results.manual_import", "Game", gameId, { rows: rows.length, ok: out.filter((o) => o.ok).length });
  return out;
}

export function newWebhookSecret() {
  return `hvsk_${randomToken(24)}`;
}

/** Only allow iframe embeds for https origins the admin allow-listed. */
export function embedAllowed(game: Game) {
  if (game.integrationMode !== "EMBED" || !game.url || !game.allowedOrigin) return false;
  try {
    const u = new URL(game.url);
    return u.protocol === "https:" || !env.isProd ? u.origin === new URL(game.allowedOrigin).origin : false;
  } catch {
    return false;
  }
}

// ───────────── Multiplayer built-ins (server-authoritative rooms) ─────────────

type TriviaState = {
  kind: "trivia";
  phase: "LOBBY" | "ROUND" | "RESULT" | "ENDED";
  round: number;
  roundEndsAt?: number;
  resultUntil?: number;
  questions: { id: string; prompt: string; options: string[]; answer: number }[];
  players: Record<string, { name: string; score: number }>;
  answers: Record<string, Record<string, { choice: number; at: number }>>;
};

type CipherState = {
  kind: "codebreaker";
  phase: "LOBBY" | "PLAYING" | "SOLVED" | "FAILED";
  secret: string;
  length: number;
  maxGuesses: number;
  startedAt?: number;
  players: Record<string, { name: string }>;
  guesses: { by: string; name: string; guess: string; bulls: number; cows: number; at: number }[];
};

const ROUND_MS = 15_000;
const RESULT_MS = 4_000;

async function displayName(userId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } });
  return u.profile?.displayName || u.name.split(" ")[0];
}

export async function createRoom(game: Game, userId: string, activityId?: string) {
  if (game.builtinKey !== "trivia" && game.builtinKey !== "codebreaker") throw badRequest("This game has no multiplayer rooms");
  let state: TriviaState | CipherState;
  const name = await displayName(userId);
  if (game.builtinKey === "trivia") {
    const pool = await prisma.question.findMany({ where: { type: { in: ["SINGLE", "TRUE_FALSE"] } }, take: 200 });
    if (pool.length < 3) throw badRequest("Add some single-answer questions to a question bank first");
    const picked = shuffle(pool).slice(0, 7);
    state = {
      kind: "trivia", phase: "LOBBY", round: -1,
      questions: picked.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options as string[], answer: (q.answer as number[])[0] })),
      players: { [userId]: { name, score: 0 } }, answers: {},
    };
  } else {
    const digits = shuffle(["1", "2", "3", "4", "5", "6", "7", "8", "9"]).slice(0, 4).join("");
    state = { kind: "codebreaker", phase: "LOBBY", secret: digits, length: 4, maxGuesses: 12, players: { [userId]: { name } }, guesses: [] };
  }
  let code = shortCode(5);
  while (await prisma.gameSession.findUnique({ where: { code } })) code = shortCode(5);
  return prisma.gameSession.create({ data: { gameId: game.id, code, hostId: userId, activityId, state: state as unknown as Prisma.InputJsonValue } });
}

async function saveState(s: GameSession, state: TriviaState | CipherState, extra: Prisma.GameSessionUpdateManyMutationInput = {}) {
  const r = await prisma.gameSession.updateMany({ where: { id: s.id, version: s.version }, data: { state: state as unknown as Prisma.InputJsonValue, version: { increment: 1 }, ...extra } });
  if (!r.count) throw conflict("Room updated by someone else — try again");
}

/** Advances timers lazily so rooms progress without a background worker. */
async function tickRoom(s: GameSession): Promise<GameSession> {
  const st = s.state as unknown as TriviaState;
  if (st?.kind !== "trivia") return s;
  const now = Date.now();
  let changed = false;
  const allAnswered = st.phase === "ROUND" && Object.keys(st.answers[st.round] ?? {}).length >= Object.keys(st.players).length;
  if (st.phase === "ROUND" && (now > (st.roundEndsAt ?? 0) || allAnswered)) {
    const q = st.questions[st.round];
    const start = (st.roundEndsAt ?? now) - ROUND_MS;
    for (const [uid, a] of Object.entries(st.answers[st.round] ?? {})) {
      if (a.choice === q.answer && st.players[uid]) st.players[uid].score += 100 + Math.round(100 * Math.max(0, 1 - (a.at - start) / ROUND_MS));
    }
    st.phase = "RESULT"; st.resultUntil = now + RESULT_MS; changed = true;
  } else if (st.phase === "RESULT" && now > (st.resultUntil ?? 0)) {
    if (st.round + 1 >= st.questions.length) { st.phase = "ENDED"; changed = true; }
    else { st.round++; st.phase = "ROUND"; st.roundEndsAt = now + ROUND_MS; changed = true; }
  }
  if (!changed) return s;
  try {
    await saveState(s, st, st.phase === "ENDED" ? { status: "ENDED", endedAt: new Date() } : {});
    if (st.phase === "ENDED") await finishRoom(s.id);
  } catch { /* another poller advanced it */ }
  return prisma.gameSession.findUniqueOrThrow({ where: { id: s.id } });
}

async function finishRoom(sessionId: string) {
  const s = await prisma.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
  const st = s.state as unknown as TriviaState | CipherState;
  if (st.kind === "trivia") {
    for (const [uid, p] of Object.entries(st.players)) await recordGameResult({ gameId: s.gameId, userId: uid, score: p.score, source: "BUILTIN", externalId: `room:${s.id}:${uid}`, sessionId: s.id });
  } else {
    const solved = st.phase === "SOLVED";
    const score = solved ? Math.max(100, 1000 - 60 * (st.guesses.length - 1) - Math.round((Date.now() - (st.startedAt ?? Date.now())) / 2000)) : 25;
    for (const uid of Object.keys(st.players)) await recordGameResult({ gameId: s.gameId, userId: uid, score, source: "BUILTIN", externalId: `room:${s.id}:${uid}`, sessionId: s.id, meta: { guesses: st.guesses.length, solved } });
  }
}

export async function roomAction(code: string, userId: string, action: "join" | "start" | "answer" | "guess" | "leave", payload: { choice?: number; guess?: string } = {}) {
  let s = await prisma.gameSession.findUnique({ where: { code: code.toUpperCase() } });
  if (!s) throw notFound("Room not found");
  s = await tickRoom(s);
  const st = s.state as unknown as TriviaState | CipherState;
  const game = await prisma.game.findUniqueOrThrow({ where: { id: s.gameId } });
  if (action === "join") {
    if (st.players[userId]) return { ok: true };
    if (st.phase !== "LOBBY") throw badRequest("This room has already started");
    if (Object.keys(st.players).length >= game.maxPlayers) throw conflict("Room is full");
    st.players[userId] = st.kind === "trivia" ? { name: await displayName(userId), score: 0 } : { name: await displayName(userId) };
    await saveState(s, st);
    return { ok: true };
  }
  if (!st.players[userId]) throw forbidden("Join the room first");
  if (action === "leave") {
    if (st.phase === "LOBBY") { delete st.players[userId]; await saveState(s, st); }
    return { ok: true };
  }
  if (action === "start") {
    if (s.hostId !== userId) throw forbidden("Only the room creator can start");
    if (st.phase !== "LOBBY") throw badRequest("Already started");
    if (Object.keys(st.players).length < game.minPlayers) throw badRequest(`Need at least ${game.minPlayers} players`);
    if (st.kind === "trivia") { st.phase = "ROUND"; st.round = 0; st.roundEndsAt = Date.now() + ROUND_MS; }
    else { st.phase = "PLAYING"; st.startedAt = Date.now(); }
    await saveState(s, st, { status: "RUNNING", startedAt: new Date() });
    return { ok: true };
  }
  if (action === "answer" && st.kind === "trivia") {
    if (st.phase !== "ROUND") throw badRequest("Round is closed");
    st.answers[st.round] ??= {};
    if (st.answers[st.round][userId]) throw conflict("Already answered");
    const c = Number(payload.choice);
    if (!Number.isInteger(c) || c < 0 || c >= st.questions[st.round].options.length) throw badRequest("Invalid choice");
    st.answers[st.round][userId] = { choice: c, at: Date.now() };
    await saveState(s, st);
    return { ok: true };
  }
  if (action === "guess" && st.kind === "codebreaker") {
    if (st.phase !== "PLAYING") throw badRequest("The code is not active");
    const g = String(payload.guess ?? "");
    if (!/^[1-9]{4}$/.test(g) || new Set(g).size !== 4) throw badRequest("Guess 4 different digits from 1–9");
    let bulls = 0, cows = 0;
    for (let i = 0; i < 4; i++) { if (g[i] === st.secret[i]) bulls++; else if (st.secret.includes(g[i])) cows++; }
    st.guesses.push({ by: userId, name: st.players[userId].name, guess: g, bulls, cows, at: Date.now() });
    if (bulls === 4) st.phase = "SOLVED";
    else if (st.guesses.length >= st.maxGuesses) st.phase = "FAILED";
    const done = st.phase === "SOLVED" || st.phase === "FAILED";
    await saveState(s, st, done ? { status: "ENDED", endedAt: new Date() } : {});
    if (done) await finishRoom(s.id);
    return { ok: true, bulls, cows };
  }
  throw badRequest("Unknown action");
}

export async function roomState(code: string, userId: string) {
  let s = await prisma.gameSession.findUnique({ where: { code: code.toUpperCase() }, include: { game: true } });
  if (!s) throw notFound("Room not found");
  const ticked = await tickRoom(s);
  s = { ...ticked, game: s.game };
  const st = s.state as unknown as TriviaState | CipherState;
  const base = { code: s.code, game: { name: s.game.name, slug: s.game.slug, key: s.game.builtinKey }, isHost: s.hostId === userId, joined: !!st.players[userId], serverNow: Date.now(), phase: st.phase };
  if (st.kind === "trivia") {
    const q = st.round >= 0 ? st.questions[st.round] : null;
    const reveal = st.phase === "RESULT" || st.phase === "ENDED";
    return {
      ...base, kind: "trivia", round: st.round, total: st.questions.length, roundEndsAt: st.roundEndsAt, resultUntil: st.resultUntil,
      question: q && st.phase !== "ENDED" ? { prompt: q.prompt, options: q.options, answer: reveal ? q.answer : undefined } : null,
      myAnswer: st.answers[st.round]?.[userId]?.choice ?? null,
      answered: Object.keys(st.answers[st.round] ?? {}).length,
      players: Object.entries(st.players).map(([id, p]) => ({ id, name: p.name, score: p.score, me: id === userId })).sort((a, b) => b.score - a.score),
    };
  }
  return {
    ...base, kind: "codebreaker", length: st.length, maxGuesses: st.maxGuesses, guesses: st.guesses,
    players: Object.entries(st.players).map(([id, p]) => ({ id, name: p.name, me: id === userId })),
    secret: st.phase === "SOLVED" || st.phase === "FAILED" ? st.secret : undefined,
  };
}
