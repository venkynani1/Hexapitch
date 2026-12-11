import ExcelJS from "exceljs";
import { z } from "zod";
import { QuestionType, type Question, type QuizSession, type Prisma } from "@prisma/client";
import { prisma } from "../db";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { shortCode } from "../crypto";
import { shuffle } from "../utils";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { grantRewards, evaluateAchievements } from "./gamification";
import { recordParticipation } from "./activities";
import { logEngagement } from "../engagement";

export const QUIZ_MODES = {
  CLASSIC: "Classic — answer, score, repeat",
  SPEED: "Speed battle — shorter timers, big speed bonus",
  TEAM: "Team battle — scores pooled by team",
  SURVIVAL: "Survival — 3 lives, wrong answers cost a life",
  KNOCKOUT: "Knockout — lowest quarter drops out each round",
  MYSTERY: "Mystery — hidden topics, random point multipliers",
  BOSS: "Boss battle — the final question is worth triple",
  PRACTICE: "Self-paced practice",
} as const;

export type QuizSettings = { randomizeQuestions?: boolean; randomizeOptions?: boolean; speedBonus?: boolean; showExplanations?: boolean; lives?: number };

export const questionInput = z.object({
  bankId: z.string(),
  type: z.nativeEnum(QuestionType),
  prompt: z.string().trim().min(3).max(2000),
  code: z.string().max(5000).optional().nullable(),
  mediaUrl: z.string().max(1000).optional().nullable(),
  options: z.any().optional(),
  answer: z.any(),
  explanation: z.string().max(2000).optional().nullable(),
  topic: z.string().max(80).optional().nullable(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  points: z.coerce.number().int().min(0).max(1000).default(100),
  timeLimit: z.coerce.number().int().min(5).max(300).default(20),
  tags: z.array(z.string()).default([]),
});
export type QuestionInput = z.infer<typeof questionInput>;

/** Validates the shape of options/answer for each question type. */
export function validateQuestion(q: Pick<QuestionInput, "type" | "options" | "answer">) {
  const opts = q.options;
  const ans = q.answer;
  const isIdxArr = (a: unknown) => Array.isArray(a) && a.every((x) => Number.isInteger(x));
  switch (q.type) {
    case "SINGLE": case "IMAGE": case "AUDIO": case "CODE_OUTPUT":
      if (!Array.isArray(opts) || opts.length < 2) throw badRequest("Add at least two options");
      if (!isIdxArr(ans) || ans.length !== 1 || ans[0] >= opts.length) throw badRequest("Pick exactly one correct option");
      break;
    case "TRUE_FALSE":
      if (!isIdxArr(ans) || ans.length !== 1 || ans[0] > 1) throw badRequest("Answer must be True or False");
      break;
    case "MULTIPLE":
      if (!Array.isArray(opts) || opts.length < 2) throw badRequest("Add at least two options");
      if (!isIdxArr(ans) || !ans.length || ans.some((i: number) => i >= opts.length)) throw badRequest("Pick at least one correct option");
      break;
    case "FILL_BLANK":
      if (!Array.isArray(ans) || !ans.length || ans.some((a) => typeof a !== "string" || !a.trim())) throw badRequest("Add at least one accepted answer");
      break;
    case "NUMERIC":
      if (typeof ans?.value !== "number") throw badRequest("Numeric answers need a value");
      break;
    case "MATCH":
      if (!opts?.left?.length || opts.left.length !== opts?.right?.length) throw badRequest("Match questions need equal left and right lists");
      break;
    case "ORDER":
      if (!Array.isArray(opts) || opts.length < 2) throw badRequest("Add at least two items in the correct order");
      break;
    case "OPEN":
      break;
  }
}

export function normaliseQuestion(q: QuestionInput) {
  const out = { ...q };
  if (q.type === "TRUE_FALSE") out.options = ["True", "False"];
  if (q.type === "ORDER") out.answer = (q.options as string[]).map((_, i) => i);
  if (q.type === "MATCH") out.answer = (q.options.left as string[]).map((_: string, i: number) => i);
  if (q.type === "OPEN") out.answer = q.answer ?? null;
  validateQuestion(out);
  return out;
}

/** Returns whether a submitted answer is correct. OPEN questions are never auto-correct. */
export function grade(q: Pick<Question, "type" | "answer" | "options">, submitted: unknown): boolean {
  const ans = q.answer as never as unknown;
  switch (q.type) {
    case "SINGLE": case "IMAGE": case "AUDIO": case "CODE_OUTPUT": case "TRUE_FALSE":
      return Array.isArray(submitted) && submitted.length === 1 && submitted[0] === (ans as number[])[0];
    case "MULTIPLE": {
      if (!Array.isArray(submitted)) return false;
      const a = [...(ans as number[])].sort().join(",");
      return [...new Set(submitted as number[])].sort().join(",") === a;
    }
    case "FILL_BLANK": {
      const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
      return typeof submitted === "string" && (ans as string[]).some((a) => norm(a) === norm(submitted));
    }
    case "NUMERIC": {
      const { value, tolerance = 0 } = ans as { value: number; tolerance?: number };
      const n = typeof submitted === "number" ? submitted : Number(submitted);
      return !Number.isNaN(n) && Math.abs(n - value) <= tolerance;
    }
    case "MATCH": case "ORDER":
      return Array.isArray(submitted) && JSON.stringify(submitted) === JSON.stringify(ans);
    default:
      return false;
  }
}

export function scoreAnswer(opts: { correct: boolean; points: number; responseMs: number; limitMs: number; speedBonus: boolean; streak: number; multiplier?: number }) {
  if (!opts.correct) return 0;
  let pts = opts.points;
  if (opts.speedBonus) {
    const frac = Math.max(0, Math.min(1, 1 - opts.responseMs / opts.limitMs));
    pts = Math.round(opts.points * (0.5 + 0.5 * frac));
  }
  pts += Math.min(opts.streak, 5) * 10;
  return Math.round(pts * (opts.multiplier ?? 1));
}

/** Question view sent to players — never includes the answer. Options keep their original indices. */
export function publicQuestion(q: Question, optionOrder?: number[], hideTopic = false) {
  const base = { id: q.id, type: q.type, prompt: q.prompt, code: q.code, mediaUrl: q.mediaUrl, points: q.points, timeLimit: q.timeLimit, topic: hideTopic ? null : q.topic };
  if (q.type === "MATCH") {
    const o = q.options as { left: string[]; right: string[] };
    const order = optionOrder ?? o.right.map((_, i) => i);
    return { ...base, left: o.left, right: order.map((i) => ({ i, text: o.right[i] })) };
  }
  if (Array.isArray(q.options)) {
    const opts = q.options as string[];
    const order = optionOrder ?? opts.map((_, i) => i);
    return { ...base, options: order.map((i) => ({ i, text: opts[i] })) };
  }
  return base;
}

// ───────────── Bank / quiz CRUD helpers ─────────────

export async function createQuestion(input: QuestionInput, aiGenerated = false) {
  const q = normaliseQuestion(questionInput.parse(input));
  return prisma.question.create({ data: { ...q, options: q.options ?? undefined, answer: q.answer as Prisma.InputJsonValue, aiGenerated } });
}

export const QUESTION_TEMPLATE_COLUMNS = ["Type", "Prompt", "Code", "Media URL", "Option A", "Option B", "Option C", "Option D", "Option E", "Option F", "Answer", "Explanation", "Topic", "Difficulty", "Points", "Time (sec)"];

export async function questionTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Questions");
  ws.addRow(QUESTION_TEMPLATE_COLUMNS).font = { bold: true };
  ws.addRow(["SINGLE", "Which HTTP method is idempotent?", "", "", "POST", "PUT", "PATCH", "CONNECT", "", "", "B", "PUT replaces the resource, so repeating it has the same effect.", "Web", "EASY", 100, 20]);
  ws.addRow(["MULTIPLE", "Which are JavaScript primitives?", "", "", "string", "object", "symbol", "array", "", "", "A,C", "", "JavaScript", "MEDIUM", 100, 25]);
  ws.addRow(["TRUE_FALSE", "SQL is case-sensitive for keywords.", "", "", "", "", "", "", "", "", "False", "", "SQL", "EASY", 50, 15]);
  ws.addRow(["FILL_BLANK", "The ___ keyword declares a block-scoped constant in JS.", "", "", "", "", "", "", "", "", "const", "", "JavaScript", "EASY", 100, 20]);
  ws.addRow(["NUMERIC", "How many bits are in a byte?", "", "", "", "", "", "", "", "", "8", "", "Basics", "EASY", 100, 15]);
  ws.addRow(["CODE_OUTPUT", "What does this print?", "print(len('hexa'))", "", "3", "4", "5", "Error", "", "", "B", "", "Python", "EASY", 100, 20]);
  ws.addRow(["ORDER", "Put the SDLC phases in order", "", "", "Requirements", "Design", "Build", "Test", "Deploy", "", "", "List options in the CORRECT order; players see them shuffled.", "Process", "MEDIUM", 150, 30]);
  ws.addRow(["MATCH", "Match the language to its creator", "", "", "Python=Guido van Rossum", "Java=James Gosling", "C=Dennis Ritchie", "", "", "", "", "Write each option as left=right.", "History", "MEDIUM", 150, 30]);
  ws.columns.forEach((c) => (c.width = 18));
  const info = wb.addWorksheet("Help");
  [
    "Type: SINGLE, MULTIPLE, TRUE_FALSE, FILL_BLANK, NUMERIC, IMAGE, AUDIO, CODE_OUTPUT, MATCH, ORDER, OPEN",
    "Answer: letter(s) for option questions (B or A,C); True/False; accepted answers separated by | for FILL_BLANK; number or number±tolerance for NUMERIC",
    "IMAGE / AUDIO: put the file URL in Media URL and use options like SINGLE",
    "Difficulty: EASY, MEDIUM, HARD",
  ].forEach((l) => info.addRow([l]));
  info.getColumn(1).width = 120;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function importQuestions(bankId: string, buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  const header = (ws.getRow(1).values as unknown[]).slice(1).map((v) => String(v ?? "").trim().toLowerCase());
  const col = (name: string) => header.indexOf(name.toLowerCase()) + 1;
  const results: { row: number; ok: boolean; error?: string }[] = [];
  const letters = "ABCDEF";
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const get = (n: string) => { const c = col(n); if (!c) return ""; const v = row.getCell(c).value; return v == null ? "" : String(typeof v === "object" && "result" in v ? v.result : v).trim(); };
    const type = get("Type").toUpperCase() as QuestionType;
    if (!type && !get("Prompt")) continue;
    try {
      if (!Object.values(QuestionType).includes(type)) throw badRequest(`Unknown type "${type}"`);
      const rawOpts = letters.split("").map((l) => get(`Option ${l}`)).filter(Boolean);
      const ansRaw = get("Answer");
      let options: unknown = rawOpts;
      let answer: unknown;
      if (["SINGLE", "MULTIPLE", "IMAGE", "AUDIO", "CODE_OUTPUT"].includes(type)) {
        answer = ansRaw.split(/[,\s]+/).filter(Boolean).map((l) => letters.indexOf(l.toUpperCase()));
      } else if (type === "TRUE_FALSE") {
        answer = [/^t/i.test(ansRaw) ? 0 : 1];
      } else if (type === "FILL_BLANK") {
        answer = ansRaw.split("|").map((s) => s.trim()).filter(Boolean);
      } else if (type === "NUMERIC") {
        const [v, t] = ansRaw.split(/±|\+\/-/).map((s) => Number(s.trim()));
        answer = { value: v, tolerance: Number.isFinite(t) ? t : 0 };
      } else if (type === "MATCH") {
        const pairs = rawOpts.map((o) => o.split("=").map((s) => s.trim()));
        options = { left: pairs.map((p) => p[0]), right: pairs.map((p) => p[1] ?? "") };
      }
      await createQuestion({
        bankId, type, prompt: get("Prompt"), code: get("Code") || null, mediaUrl: get("Media URL") || null, options, answer,
        explanation: get("Explanation") || null, topic: get("Topic") || null, difficulty: (get("Difficulty").toUpperCase() || "MEDIUM") as "MEDIUM",
        points: Number(get("Points")) || 100, timeLimit: Number(get("Time (sec)")) || 20, tags: [],
      });
      results.push({ row: r, ok: true });
    } catch (e) {
      results.push({ row: r, ok: false, error: (e as Error).message });
    }
  }
  return results;
}

// ───────────── Live sessions ─────────────

const GRACE_MS = 800;

export async function createLiveSession(quizId: string, actor: Actor, activityId?: string) {
  const quiz = await prisma.quiz.findUnique({ where: { id: quizId }, include: { questions: { orderBy: { order: "asc" }, include: { question: true } } } });
  if (!quiz) throw notFound("Quiz not found");
  if (!quiz.questions.length) throw badRequest("Add questions to the quiz first");
  const settings = quiz.settings as QuizSettings;
  let ids = quiz.questions.map((q) => q.questionId);
  if (settings.randomizeQuestions) ids = shuffle(ids);
  const optionOrders: Record<string, number[]> = {};
  for (const { question: q } of quiz.questions) {
    const n = q.type === "MATCH" ? (q.options as { right: string[] }).right.length : Array.isArray(q.options) ? (q.options as string[]).length : 0;
    if (!n) continue;
    const base = Array.from({ length: n }, (_, i) => i);
    optionOrders[q.id] = q.type === "ORDER" || q.type === "MATCH" || (settings.randomizeOptions && q.type !== "TRUE_FALSE") ? shuffle(base) : base;
  }
  let code = shortCode(6);
  while (await prisma.quizSession.findUnique({ where: { joinCode: code } })) code = shortCode(6);
  const s = await prisma.quizSession.create({ data: { quizId, hostId: actor.id, activityId, joinCode: code, questionOrder: ids, optionOrders } });
  await audit(actor.id, "quiz.session.create", "QuizSession", s.id, { quizId, activityId });
  return s;
}

async function loadSession(id: string) {
  const s = await prisma.quizSession.findUnique({ where: { id }, include: { quiz: true } });
  if (!s) throw notFound("Session not found");
  return s;
}

/** Lazily advances QUESTION → REVEAL when the server-side timer expires. */
async function tick(s: QuizSession) {
  if (s.status === "QUESTION" && s.questionEndsAt && s.questionEndsAt.getTime() + GRACE_MS < Date.now()) {
    const r = await prisma.quizSession.updateMany({ where: { id: s.id, version: s.version, status: "QUESTION" }, data: { status: "REVEAL", version: { increment: 1 } } });
    if (r.count) await afterReveal(s.id);
    return prisma.quizSession.findUniqueOrThrow({ where: { id: s.id } });
  }
  return s;
}

/** Mode-specific consequences once a question closes (survival lives, knockouts). */
async function afterReveal(sessionId: string) {
  const s = await prisma.quizSession.findUniqueOrThrow({ where: { id: sessionId }, include: { quiz: true } });
  const qid = s.questionOrder[s.currentIndex];
  if (!qid) return;
  if (s.quiz.mode === "SURVIVAL") {
    const parts = await prisma.quizParticipant.findMany({ where: { sessionId, removed: false, lives: { gt: 0 } }, include: { answers: { where: { questionId: qid } } } });
    for (const p of parts) {
      if (!p.answers[0]?.correct) await prisma.quizParticipant.update({ where: { id: p.id }, data: { lives: { decrement: 1 }, streak: 0 } });
    }
  } else {
    // reset streaks for non-answerers
    const answered = await prisma.quizAnswer.findMany({ where: { sessionId, questionId: qid }, select: { participantId: true } });
    await prisma.quizParticipant.updateMany({ where: { sessionId, id: { notIn: answered.map((a) => a.participantId) } }, data: { streak: 0 } });
  }
  if (s.quiz.mode === "KNOCKOUT" && s.currentIndex < s.questionOrder.length - 1) {
    const alive = await prisma.quizParticipant.findMany({ where: { sessionId, removed: false, lives: { gt: 0 } }, orderBy: { score: "asc" } });
    const cut = Math.floor(alive.length / 4);
    if (alive.length - cut >= 2 && cut > 0) {
      await prisma.quizParticipant.updateMany({ where: { id: { in: alive.slice(0, cut).map((p) => p.id) } }, data: { lives: 0 } });
    }
  }
}

function multiplierFor(s: QuizSession & { quiz: { mode: string } }, index: number) {
  if (s.quiz.mode === "BOSS" && index === s.questionOrder.length - 1) return 3;
  if (s.quiz.mode === "MYSTERY") {
    const seed = [...s.id].reduce((a, c) => a + c.charCodeAt(0), 0) + index * 7;
    return [1, 1, 2, 1, 3, 1, 2][seed % 7];
  }
  return 1;
}

function timeLimitFor(q: Question, mode: string) {
  return mode === "SPEED" ? Math.max(5, Math.round(q.timeLimit * 0.6)) : q.timeLimit;
}

export async function joinSession(code: string, userId: string, nickname?: string) {
  const s = await prisma.quizSession.findUnique({ where: { joinCode: code.trim().toUpperCase() }, include: { quiz: true, activity: true } });
  if (!s || s.status === "ENDED") throw notFound("No live quiz with that code");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: { include: { house: true } } } });
  if (s.activity) {
    const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId: s.activity.id, userId } } });
    if (s.activity.registrationRequired && (!reg || reg.status !== "REGISTERED")) throw forbidden("Register for this activity to join the quiz");
  }
  const existing = await prisma.quizParticipant.findUnique({ where: { sessionId_userId: { sessionId: s.id, userId } } });
  if (existing?.removed) throw forbidden("The host removed you from this session");
  const settings = s.quiz.settings as QuizSettings;
  const p = existing
    ? await prisma.quizParticipant.update({ where: { id: existing.id }, data: { lastSeenAt: new Date() } })
    : await prisma.quizParticipant.create({
        data: {
          sessionId: s.id, userId,
          nickname: (nickname || user.profile?.displayName || user.name.split(" ")[0]).slice(0, 24),
          teamName: s.quiz.mode === "TEAM" ? user.profile?.house?.name ?? "Free agents" : null,
          lives: s.quiz.mode === "SURVIVAL" ? settings.lives ?? 3 : 1,
          // Late joiners in survival/knockout start eliminated once play has begun
          ...(s.status !== "LOBBY" && (s.quiz.mode === "KNOCKOUT" || s.quiz.mode === "SURVIVAL") ? { lives: 0 } : {}),
        },
      });
  await logEngagement(userId, "QUIZ", s.id, true);
  return { sessionId: s.id, participantId: p.id };
}

export async function hostAction(sessionId: string, action: "start" | "next" | "reveal" | "leaderboard" | "pause" | "resume" | "end" | "extend", actor: Actor, extra?: { seconds?: number }) {
  let s = await loadSession(sessionId);
  if (s.hostId !== actor.id && !actor.permissions.has("activities.manage")) {
    if (!s.activityId) throw forbidden();
    const staff = await prisma.activityStaff.findFirst({ where: { activityId: s.activityId, userId: actor.id, role: "HOST" } });
    if (!staff) throw forbidden("You are not a host for this quiz");
  }
  s = { ...(await tick(s)), quiz: s.quiz };
  const now = new Date();
  const upd = async (data: Prisma.QuizSessionUpdateManyMutationInput) => {
    const r = await prisma.quizSession.updateMany({ where: { id: s.id, version: s.version }, data: { ...data, version: { increment: 1 } } });
    if (!r.count) throw conflict("Session changed — refresh and try again");
  };
  const startQuestion = async (index: number) => {
    const q = await prisma.question.findUniqueOrThrow({ where: { id: s.questionOrder[index] } });
    const ms = timeLimitFor(q, s.quiz.mode) * 1000;
    await upd({ status: "QUESTION", currentIndex: index, questionStartedAt: now, questionEndsAt: new Date(now.getTime() + ms), pausedRemainingMs: null, pausedFrom: null });
  };
  switch (action) {
    case "start":
      if (s.status !== "LOBBY") throw badRequest("Quiz already started");
      await startQuestion(0);
      if (s.activityId) await prisma.activity.updateMany({ where: { id: s.activityId, status: { in: ["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "SCHEDULED"] } }, data: { status: "LIVE" } });
      break;
    case "reveal":
      if (s.status !== "QUESTION") throw badRequest("No open question");
      await upd({ status: "REVEAL", questionEndsAt: now });
      await afterReveal(s.id);
      break;
    case "leaderboard":
      if (!["REVEAL", "QUESTION"].includes(s.status)) throw badRequest("Reveal the answer first");
      if (s.status === "QUESTION") { await upd({ status: "REVEAL", questionEndsAt: now }); await afterReveal(s.id); s = { ...(await prisma.quizSession.findUniqueOrThrow({ where: { id: s.id } })), quiz: s.quiz }; }
      await upd({ status: "LEADERBOARD" });
      break;
    case "next": {
      if (!["REVEAL", "LEADERBOARD"].includes(s.status)) throw badRequest("Reveal the answer first");
      const alive = await prisma.quizParticipant.count({ where: { sessionId: s.id, removed: false, lives: { gt: 0 } } });
      if (s.currentIndex + 1 >= s.questionOrder.length || ((s.quiz.mode === "SURVIVAL" || s.quiz.mode === "KNOCKOUT") && alive <= 1)) return endSession(s.id, actor);
      await startQuestion(s.currentIndex + 1);
      break;
    }
    case "pause":
      if (s.status === "PAUSED" || s.status === "ENDED" || s.status === "LOBBY") throw badRequest("Nothing to pause");
      await upd({ status: "PAUSED", pausedFrom: s.status, pausedRemainingMs: s.status === "QUESTION" && s.questionEndsAt ? Math.max(0, s.questionEndsAt.getTime() - now.getTime()) : null });
      break;
    case "resume":
      if (s.status !== "PAUSED") throw badRequest("Session is not paused");
      await upd({ status: s.pausedFrom ?? "REVEAL", questionEndsAt: s.pausedRemainingMs != null ? new Date(now.getTime() + s.pausedRemainingMs) : s.questionEndsAt, pausedRemainingMs: null, pausedFrom: null });
      break;
    case "extend":
      if (s.status !== "QUESTION" || !s.questionEndsAt) throw badRequest("No running question");
      await upd({ questionEndsAt: new Date(s.questionEndsAt.getTime() + (extra?.seconds ?? 10) * 1000) });
      break;
    case "end":
      return endSession(s.id, actor);
  }
  await audit(actor.id, `quiz.${action}`, "QuizSession", s.id);
  return { ok: true };
}

export async function removeParticipant(sessionId: string, participantId: string, actor: Actor) {
  const s = await loadSession(sessionId);
  if (s.hostId !== actor.id && !actor.permissions.has("activities.manage")) throw forbidden();
  await prisma.quizParticipant.update({ where: { id: participantId }, data: { removed: true } });
  await audit(actor.id, "quiz.remove_participant", "QuizSession", sessionId, { participantId });
}

export async function submitLiveAnswer(sessionId: string, userId: string, questionId: string, answer: unknown) {
  let s = await loadSession(sessionId);
  s = { ...(await tick(s)), quiz: s.quiz };
  if (s.status !== "QUESTION") throw badRequest("Time's up for this question");
  const qid = s.questionOrder[s.currentIndex];
  if (qid !== questionId) throw badRequest("That question is no longer active");
  const now = Date.now();
  if (!s.questionEndsAt || now > s.questionEndsAt.getTime() + GRACE_MS) throw badRequest("Time's up for this question");
  const p = await prisma.quizParticipant.findUnique({ where: { sessionId_userId: { sessionId, userId } } });
  if (!p || p.removed) throw forbidden("Join the quiz first");
  if (p.lives <= 0) throw badRequest("You have been eliminated — enjoy the show!");
  const q = await prisma.question.findUniqueOrThrow({ where: { id: qid } });
  const responseMs = Math.max(0, now - (s.questionStartedAt?.getTime() ?? now));
  const correct = grade(q, answer);
  const settings = s.quiz.settings as QuizSettings;
  const points = scoreAnswer({
    correct, points: q.points, responseMs, limitMs: timeLimitFor(q, s.quiz.mode) * 1000,
    speedBonus: settings.speedBonus !== false || s.quiz.mode === "SPEED", streak: p.streak, multiplier: multiplierFor(s, s.currentIndex),
  });
  try {
    await prisma.$transaction([
      prisma.quizAnswer.create({ data: { sessionId, participantId: p.id, questionId: qid, answer: answer as Prisma.InputJsonValue, correct, points, responseMs } }),
      prisma.quizParticipant.update({ where: { id: p.id }, data: { score: { increment: points }, streak: correct ? { increment: 1 } : 0, lastSeenAt: new Date() } }),
    ]);
  } catch {
    throw conflict("You already answered this question");
  }
  return { received: true };
}

export async function endSession(sessionId: string, actor: Actor) {
  const s = await loadSession(sessionId);
  if (s.status !== "ENDED") {
    await prisma.quizSession.update({ where: { id: sessionId }, data: { status: "ENDED", endedAt: new Date(), version: { increment: 1 } } });
  }
  await issueQuizRewards(sessionId, actor.id);
  await audit(actor.id, "quiz.end", "QuizSession", sessionId);
  return { ok: true };
}

async function issueQuizRewards(sessionId: string, actorId: string) {
  const s = await prisma.quizSession.findUniqueOrThrow({ where: { id: sessionId }, include: { activity: true } });
  if (s.rewardsIssuedAt) return;
  const parts = await prisma.quizParticipant.findMany({ where: { sessionId, removed: false }, orderBy: { score: "desc" } });
  const a = s.activity;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (a) await recordParticipation(a.id, p.userId, p.score);
    const answered = await prisma.quizAnswer.count({ where: { participantId: p.id } });
    if (!answered) continue;
    const xp = a ? 0 : 15 + (i < 3 ? [40, 25, 15][i] : 0); // activity-linked quizzes reward on result publication
    if (xp) await grantRewards({ userId: p.userId, xp, coins: i < 3 ? [20, 10, 5][i] : 0, reason: `Live quiz${i < 3 ? ` — #${i + 1}` : ""}`, sourceType: "QUIZ", sourceId: sessionId, key: `quiz:${sessionId}:${p.userId}`, createdById: actorId });
    else await evaluateAchievements(p.userId);
  }
  if (a && a.status === "LIVE") await prisma.activity.update({ where: { id: a.id }, data: { status: "COMPLETED" } });
  await prisma.quizSession.update({ where: { id: sessionId }, data: { rewardsIssuedAt: new Date() } });
}

/** Single polling endpoint for players, host and spectator screens. */
export async function sessionState(sessionId: string, viewer: { userId?: string; role: "player" | "host" | "spectator" }) {
  let s = await loadSession(sessionId);
  s = { ...(await tick(s)), quiz: s.quiz };
  const qid = s.questionOrder[s.currentIndex];
  const q = qid ? await prisma.question.findUnique({ where: { id: qid } }) : null;
  const orders = (s.optionOrders ?? {}) as Record<string, number[]>;
  const participants = await prisma.quizParticipant.findMany({ where: { sessionId, removed: false }, orderBy: [{ score: "desc" }, { joinedAt: "asc" }] });
  const answeredCount = qid ? await prisma.quizAnswer.count({ where: { sessionId, questionId: qid } }) : 0;
  const reveal = ["REVEAL", "LEADERBOARD", "ENDED"].includes(s.status) || (s.status === "PAUSED" && s.pausedFrom !== "QUESTION");
  const me = viewer.userId ? participants.find((p) => p.userId === viewer.userId) ?? null : null;
  const myAnswer = me && qid ? await prisma.quizAnswer.findUnique({ where: { participantId_questionId: { participantId: me.id, questionId: qid } } }) : null;

  let distribution: number[] | null = null;
  if (q && reveal && Array.isArray(q.options)) {
    const all = await prisma.quizAnswer.findMany({ where: { sessionId, questionId: q.id }, select: { answer: true } });
    distribution = (q.options as string[]).map((_, i) => all.filter((a) => Array.isArray(a.answer) && (a.answer as number[]).includes(i)).length);
  }
  const ranking = participants.map((p, i) => ({ rank: i + 1, id: p.id, nickname: p.nickname, score: p.score, team: p.teamName, alive: p.lives > 0, streak: p.streak }));
  const teams = s.quiz.mode === "TEAM"
    ? Object.values(participants.reduce<Record<string, { team: string; score: number; members: number }>>((acc, p) => {
        const t = p.teamName ?? "Free agents";
        acc[t] ??= { team: t, score: 0, members: 0 };
        acc[t].score += p.score; acc[t].members++;
        return acc;
      }, {})).map((t) => ({ ...t, average: Math.round(t.score / t.members) })).sort((a, b) => b.average - a.average)
    : null;

  return {
    id: s.id, title: s.quiz.title, mode: s.quiz.mode, joinCode: s.joinCode, status: s.status, pausedFrom: s.pausedFrom,
    index: s.currentIndex, total: s.questionOrder.length, serverNow: Date.now(),
    endsAt: s.status === "QUESTION" ? s.questionEndsAt?.getTime() : null, remainingMs: s.pausedRemainingMs,
    multiplier: q ? multiplierFor(s, s.currentIndex) : 1,
    question: q && s.status !== "LOBBY" ? publicQuestion(q, orders[q.id], s.quiz.mode === "MYSTERY" && !reveal) : null,
    correctAnswer: q && reveal ? q.answer : null,
    explanation: q && reveal && (s.quiz.settings as QuizSettings).showExplanations !== false ? q.explanation : null,
    distribution,
    answeredCount, playerCount: participants.length, aliveCount: participants.filter((p) => p.lives > 0).length,
    participants: viewer.role === "player" ? undefined : participants.map((p) => ({ id: p.id, nickname: p.nickname, score: p.score, team: p.teamName, alive: p.lives > 0, lastSeenAt: p.lastSeenAt })),
    leaderboard: ["LEADERBOARD", "ENDED", "REVEAL"].includes(s.status) || viewer.role !== "player" ? ranking.slice(0, viewer.role === "host" ? 100 : 10) : null,
    teams,
    me: me ? { nickname: me.nickname, score: me.score, rank: ranking.find((r) => r.id === me.id)?.rank, lives: me.lives, streak: me.streak, team: me.teamName, answered: !!myAnswer, lastCorrect: reveal ? myAnswer?.correct ?? false : null, lastPoints: reveal ? myAnswer?.points ?? 0 : null } : null,
  };
}

// ───────────── Self-paced attempts ─────────────

export async function startAttempt(quizId: string, userId: string, activityId?: string) {
  const quiz = await prisma.quiz.findUnique({ where: { id: quizId }, include: { questions: { orderBy: { order: "asc" }, include: { question: true } } } });
  if (!quiz) throw notFound();
  const settings = quiz.settings as QuizSettings;
  let qs = quiz.questions.map((x) => x.question);
  if (settings.randomizeQuestions) qs = shuffle(qs);
  const orders: Record<string, number[]> = {};
  for (const q of qs) {
    const n = q.type === "MATCH" ? (q.options as { right: string[] }).right.length : Array.isArray(q.options) ? (q.options as string[]).length : 0;
    if (n) orders[q.id] = q.type === "ORDER" || q.type === "MATCH" || settings.randomizeOptions ? shuffle([...Array(n).keys()]) : [...Array(n).keys()];
  }
  const attempt = await prisma.quizAttempt.create({ data: { quizId, userId, activityId, answers: {}, score: 0, maxScore: qs.reduce((a, q) => a + q.points, 0) } });
  return { attemptId: attempt.id, title: quiz.title, questions: qs.map((q) => publicQuestion(q, orders[q.id])), timeLimitSec: qs.reduce((a, q) => a + q.timeLimit, 0) };
}

export async function submitAttempt(attemptId: string, userId: string, answers: Record<string, unknown>) {
  const attempt = await prisma.quizAttempt.findUnique({ where: { id: attemptId }, include: { quiz: { include: { questions: { include: { question: true } } } } } });
  if (!attempt || attempt.userId !== userId) throw notFound();
  if (attempt.completedAt) throw conflict("This attempt was already submitted");
  const qs = attempt.quiz.questions.map((x) => x.question);
  const allowedMs = (qs.reduce((a, q) => a + q.timeLimit, 0) + 30) * 1000;
  const late = Date.now() - attempt.startedAt.getTime() > allowedMs;
  let score = 0;
  const review = qs.map((q) => {
    const correct = !late && grade(q, answers[q.id]);
    if (correct) score += q.points;
    return { questionId: q.id, prompt: q.prompt, correct, given: answers[q.id] ?? null, answer: q.answer, explanation: q.explanation };
  });
  await prisma.quizAttempt.update({ where: { id: attemptId }, data: { answers: answers as Prisma.InputJsonValue, score, completedAt: new Date() } });
  const ratio = attempt.maxScore ? score / attempt.maxScore : 0;
  if (attempt.activityId) await recordParticipation(attempt.activityId, userId, score);
  await grantRewards({ userId, xp: Math.round(10 + 30 * ratio), reason: `Quiz: ${attempt.quiz.title}`, sourceType: "QUIZ", sourceId: attempt.quizId, key: `quizsp:${attempt.quizId}:${userId}` });
  return { score, maxScore: attempt.maxScore, late, review };
}

export async function questionAnalytics(quizId: string) {
  const links = await prisma.quizQuestion.findMany({ where: { quizId }, orderBy: { order: "asc" }, include: { question: true } });
  const out = [];
  for (const l of links) {
    const ans = await prisma.quizAnswer.findMany({ where: { questionId: l.questionId, session: { quizId } }, select: { correct: true, responseMs: true } });
    out.push({
      questionId: l.questionId, prompt: l.question.prompt, type: l.question.type, difficulty: l.question.difficulty,
      responses: ans.length, correctRate: ans.length ? Math.round((ans.filter((a) => a.correct).length / ans.length) * 100) : null,
      avgMs: ans.length ? Math.round(ans.reduce((a, b) => a + b.responseMs, 0) / ans.length) : null,
    });
  }
  return out;
}
