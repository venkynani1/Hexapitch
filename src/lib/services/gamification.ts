import { Prisma } from "@prisma/client";
import { prisma, type Tx } from "../db";
import { badRequest, conflict } from "../errors";
import { getConfig, levelFor } from "../config";
import { notify } from "./notify";

type Grant = {
  userId: string;
  amount: number;
  reason: string;
  sourceType: string;
  sourceId?: string | null;
  idempotencyKey: string;
  createdById?: string | null;
};

const inTx = async <T>(db: Tx | undefined, fn: (tx: Tx) => Promise<T>): Promise<T> =>
  db ? fn(db) : prisma.$transaction((tx) => fn(tx));

/** Adds XP exactly once per idempotency key. Updates cached totals, house contribution and active season progress. */
export async function awardXp(g: Grant, db?: Tx): Promise<{ applied: boolean; levelUp?: string }> {
  if (!Number.isInteger(g.amount) || g.amount === 0) return { applied: false };
  return inTx(db, async (tx) => {
    const profile = await tx.candidateProfile.findUnique({ where: { userId: g.userId }, select: { houseId: true, xp: true } });
    if (!profile) return { applied: false };
    const now = new Date();
    const season = await tx.season.findFirst({ where: { active: true, startAt: { lte: now }, endAt: { gte: now } } });
    const ins = await tx.xpTransaction.createMany({
      data: [{
        userId: g.userId, amount: g.amount, reason: g.reason, sourceType: g.sourceType, sourceId: g.sourceId ?? null,
        idempotencyKey: g.idempotencyKey, houseId: profile.houseId, seasonId: season?.id ?? null, createdById: g.createdById ?? null,
      }],
      skipDuplicates: true,
    });
    if (ins.count === 0) return { applied: false };
    const updated = await tx.candidateProfile.update({
      where: { userId: g.userId },
      data: { xp: { increment: g.amount }, houseContribution: profile.houseId ? { increment: Math.max(0, g.amount) } : undefined },
      select: { xp: true },
    });
    if (season && g.amount > 0) {
      const sp = await tx.seasonProgress.upsert({
        where: { seasonId_userId: { seasonId: season.id, userId: g.userId } },
        create: { seasonId: season.id, userId: g.userId, points: g.amount },
        update: { points: { increment: g.amount } },
      });
      const tiers = (season.tiers as { tier: number; points: number; reward?: string }[]) ?? [];
      const tier = tiers.filter((t) => sp.points >= t.points).reduce((m, t) => Math.max(m, t.tier), 0);
      if (tier > sp.tier) {
        await tx.seasonProgress.update({ where: { seasonId_userId: { seasonId: season.id, userId: g.userId } }, data: { tier } });
        await notify(g.userId, { kind: "ACHIEVEMENT", title: `${season.name}: Tier ${tier} unlocked!`, body: tiers.find((t) => t.tier === tier)?.reward, link: "/app/journey" }, tx);
      }
    }
    const levels = await getConfig("levels", tx);
    const before = levelFor(profile.xp, levels);
    const after = levelFor(updated.xp, levels);
    if (after.index > before.index) {
      await notify(g.userId, { kind: "ACHIEVEMENT", title: `Level up! You are now ${after.name}`, link: "/app/profile" }, tx);
      return { applied: true, levelUp: after.name };
    }
    return { applied: true };
  });
}

/** Moves HexaCoins exactly once per idempotency key. Negative amounts fail if the balance is insufficient. */
export async function moveCoins(g: Grant, db?: Tx): Promise<{ applied: boolean; balance?: number }> {
  if (!Number.isInteger(g.amount) || g.amount === 0) return { applied: false };
  return inTx(db, async (tx) => {
    const exists = await tx.coinTransaction.findUnique({ where: { idempotencyKey: g.idempotencyKey }, select: { id: true } });
    if (exists) return { applied: false };
    // Atomic conditional update guards against overspending under concurrency.
    const rows = await tx.$queryRaw<{ coins: number }[]>`
      UPDATE "CandidateProfile" SET "coins" = "coins" + ${g.amount}, "updatedAt" = now()
      WHERE "userId" = ${g.userId} AND "coins" + ${g.amount} >= 0 RETURNING "coins"`;
    if (!rows.length) {
      const p = await tx.candidateProfile.findUnique({ where: { userId: g.userId } });
      if (!p) throw badRequest("No candidate profile");
      throw conflict("Not enough HexaCoins");
    }
    try {
      await tx.coinTransaction.create({
        data: {
          userId: g.userId, amount: g.amount, balanceAfter: rows[0].coins, reason: g.reason, sourceType: g.sourceType,
          sourceId: g.sourceId ?? null, idempotencyKey: g.idempotencyKey, createdById: g.createdById ?? null,
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("Duplicate coin transaction");
      throw e;
    }
    return { applied: true, balance: rows[0].coins };
  });
}

/** Convenience: XP + coins under one key prefix. */
export async function grantRewards(
  a: { userId: string; xp?: number; coins?: number; reason: string; sourceType: string; sourceId?: string | null; key: string; createdById?: string | null },
  db?: Tx,
) {
  const run = async (tx: Tx) => {
    const xp = a.xp ? await awardXp({ ...a, amount: a.xp, idempotencyKey: `xp:${a.key}` }, tx) : { applied: false };
    const coins = a.coins ? await moveCoins({ ...a, amount: a.coins, idempotencyKey: `coin:${a.key}` }, tx) : { applied: false };
    return { xp, coins };
  };
  const out = db ? await run(db) : await prisma.$transaction(run);
  await evaluateAchievements(a.userId);
  return out;
}

// ───────────── Achievements ─────────────

export const ACHIEVEMENT_CRITERIA = {
  WELCOME: "Completes the welcome journey",
  XP_TOTAL: "Reaches a total XP",
  LEVEL: "Reaches a level number",
  ACTIVITIES_COMPLETED: "Participates in N activities",
  EVENTS_ATTENDED: "Attends N live events",
  QUIZ_WINS: "Finishes 1st in N live quizzes",
  QUIZZES_PLAYED: "Plays N quizzes",
  GAMES_PLAYED: "Plays N games",
  TEAM_ACTIVITIES: "Joins N team activities",
  LEARNING_COMPLETED: "Completes N learning resources",
  CODE_CHALLENGES: "Submits N coding challenges",
  INNOVATION_SUBMISSIONS: "Submits N innovation / designathon / hackathon entries",
  COMMUNITY_POSTS: "Creates N community posts or replies",
  MISSIONS_COMPLETED: "Completes N missions",
  SEASON_TIER: "Reaches tier N in any season",
  HOUSE_RANK_1: "Belongs to the top house at season end (manual award)",
  MANUAL: "Awarded manually by an admin",
} as const;

async function metric(userId: string, type: string): Promise<number> {
  switch (type) {
    case "XP_TOTAL":
      return (await prisma.candidateProfile.findUnique({ where: { userId }, select: { xp: true } }))?.xp ?? 0;
    case "LEVEL": {
      const p = await prisma.candidateProfile.findUnique({ where: { userId }, select: { xp: true } });
      return levelFor(p?.xp ?? 0, await getConfig("levels")).index;
    }
    case "WELCOME":
      return (await prisma.candidateProfile.findUnique({ where: { userId }, select: { welcomeCompletedAt: true } }))?.welcomeCompletedAt ? 1 : 0;
    case "ACTIVITIES_COMPLETED":
      return prisma.registration.count({ where: { userId, status: "REGISTERED", attendedAt: { not: null } } });
    case "EVENTS_ATTENDED":
      return prisma.registration.count({ where: { userId, attendedAt: { not: null }, activity: { type: { in: ["WEBINAR", "WORKSHOP", "LIVE_QUIZ", "HACKATHON", "DESIGNATHON", "INNOVATION_PITCH"] } } } });
    case "QUIZ_WINS": {
      const sessions = await prisma.quizParticipant.findMany({ where: { userId, session: { status: "ENDED" } }, select: { sessionId: true, score: true } });
      let wins = 0;
      for (const s of sessions) {
        const top = await prisma.quizParticipant.findFirst({ where: { sessionId: s.sessionId, removed: false }, orderBy: { score: "desc" } });
        if (top && top.userId === userId && top.score > 0) wins++;
      }
      return wins;
    }
    case "QUIZZES_PLAYED":
      return (await prisma.quizParticipant.count({ where: { userId } })) + (await prisma.quizAttempt.count({ where: { userId, completedAt: { not: null } } }));
    case "GAMES_PLAYED":
      return prisma.gameResult.count({ where: { userId } });
    case "TEAM_ACTIVITIES":
      return prisma.teamMember.count({ where: { userId } });
    case "LEARNING_COMPLETED":
      return prisma.resourceCompletion.count({ where: { userId } });
    case "CODE_CHALLENGES":
      return prisma.submission.count({ where: { userId, activity: { type: "CODING_CHALLENGE" } } });
    case "INNOVATION_SUBMISSIONS":
      return prisma.submission.count({ where: { userId, activity: { type: { in: ["HACKATHON", "DESIGNATHON", "INNOVATION_PITCH"] } } } });
    case "COMMUNITY_POSTS":
      return (await prisma.thread.count({ where: { authorId: userId, removedAt: null } })) + (await prisma.post.count({ where: { authorId: userId, removedAt: null } }));
    case "MISSIONS_COMPLETED":
      return prisma.missionProgress.count({ where: { userId, completedAt: { not: null } } });
    case "SEASON_TIER":
      return (await prisma.seasonProgress.aggregate({ where: { userId }, _max: { tier: true } }))._max.tier ?? 0;
    default:
      return 0;
  }
}

export async function awardAchievement(userId: string, achievementId: string, sourceId?: string, actorId?: string) {
  const ach = await prisma.achievement.findUniqueOrThrow({ where: { id: achievementId } });
  const ins = await prisma.candidateAchievement.createMany({ data: [{ userId, achievementId, sourceId }], skipDuplicates: true });
  if (!ins.count) return false;
  await notify(userId, { kind: "ACHIEVEMENT", title: `Achievement unlocked: ${ach.name}`, body: ach.description, link: "/app/profile#achievements" });
  if (ach.xpBonus || ach.coinBonus) {
    await prisma.$transaction(async (tx) => {
      if (ach.xpBonus) await awardXp({ userId, amount: ach.xpBonus, reason: `Achievement: ${ach.name}`, sourceType: "ACHIEVEMENT", sourceId: ach.id, idempotencyKey: `xp:ach:${ach.id}:${userId}`, createdById: actorId }, tx);
      if (ach.coinBonus) await moveCoins({ userId, amount: ach.coinBonus, reason: `Achievement: ${ach.name}`, sourceType: "ACHIEVEMENT", sourceId: ach.id, idempotencyKey: `coin:ach:${ach.id}:${userId}`, createdById: actorId }, tx);
    });
  }
  return true;
}

let evaluating = new Set<string>();
/** Checks all automatic achievements for a user and awards any newly met. */
export async function evaluateAchievements(userId: string) {
  if (evaluating.has(userId)) return [];
  evaluating.add(userId);
  try {
    const [all, owned] = await Promise.all([
      prisma.achievement.findMany({ where: { active: true } }),
      prisma.candidateAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    ]);
    const have = new Set(owned.map((o) => o.achievementId));
    const cache = new Map<string, number>();
    const awarded: string[] = [];
    for (const a of all) {
      if (have.has(a.id)) continue;
      const c = a.criteria as { type: string; threshold?: number };
      if (!c?.type || c.type === "MANUAL" || c.type === "HOUSE_RANK_1") continue;
      if (!cache.has(c.type)) cache.set(c.type, await metric(userId, c.type));
      if ((cache.get(c.type) ?? 0) >= (c.threshold ?? 1)) {
        if (await awardAchievement(userId, a.id)) awarded.push(a.name);
      }
    }
    return awarded;
  } finally {
    evaluating.delete(userId);
  }
}

// ───────────── Daily streak ─────────────
export async function touchStreak(userId: string) {
  const p = await prisma.candidateProfile.findUnique({ where: { userId } });
  if (!p) return;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const last = p.lastStreakDate ? new Date(p.lastStreakDate) : null;
  if (last && last.getTime() === today.getTime()) return;
  const yesterday = new Date(today.getTime() - 86400_000);
  const streak = last && last.getTime() === yesterday.getTime() ? p.streakDays + 1 : 1;
  await prisma.candidateProfile.update({ where: { userId }, data: { streakDays: streak, lastStreakDate: today } });
  const cfg = await getConfig("engagement");
  await awardXp({ userId, amount: cfg.dailyStreakXp, reason: `Daily check-in (day ${streak})`, sourceType: "STREAK", idempotencyKey: `xp:streak:${userId}:${today.toISOString().slice(0, 10)}` });
}

// ───────────── Leaderboards ─────────────
export type Board = "global" | "weekly" | "monthly" | "season" | "college" | "batch" | "house" | "friends";

export async function leaderboard(kind: Board, opts: { userId?: string; limit?: number; seasonId?: string } = {}) {
  const limit = opts.limit ?? 50;
  const visible = { showOnLeaderboard: true, user: { status: "ACTIVE" as const } };
  const nameOf = (p: { displayName: string | null; user: { name: string } }) => p.displayName || p.user.name.split(" ")[0];

  if (kind === "global" || kind === "friends") {
    let where: Prisma.CandidateProfileWhereInput = visible;
    if (kind === "friends" && opts.userId) {
      const teams = await prisma.teamMember.findMany({ where: { userId: opts.userId }, select: { teamId: true } });
      const mates = await prisma.teamMember.findMany({ where: { teamId: { in: teams.map((t) => t.teamId) } }, select: { userId: true } });
      where = { ...visible, userId: { in: [...new Set([opts.userId, ...mates.map((m) => m.userId)])] } };
    }
    const rows = await prisma.candidateProfile.findMany({ where, orderBy: [{ xp: "desc" }, { createdAt: "asc" }], take: limit, include: { user: { select: { name: true } }, house: true } });
    return rows.map((r, i) => ({ rank: i + 1, userId: r.userId, name: nameOf(r), avatar: r.avatar, house: r.house?.name, houseColor: r.house?.color, score: r.xp }));
  }
  if (kind === "weekly" || kind === "monthly") {
    const since = new Date(Date.now() - (kind === "weekly" ? 7 : 30) * 86400_000);
    const sums = await prisma.xpTransaction.groupBy({ by: ["userId"], where: { createdAt: { gte: since }, amount: { gt: 0 } }, _sum: { amount: true }, orderBy: { _sum: { amount: "desc" } }, take: limit * 2 });
    const profiles = await prisma.candidateProfile.findMany({ where: { ...visible, userId: { in: sums.map((s) => s.userId) } }, include: { user: { select: { name: true } }, house: true } });
    const byId = new Map(profiles.map((p) => [p.userId, p]));
    return sums.filter((s) => byId.has(s.userId)).slice(0, limit).map((s, i) => {
      const p = byId.get(s.userId)!;
      return { rank: i + 1, userId: s.userId, name: nameOf(p), avatar: p.avatar, house: p.house?.name, houseColor: p.house?.color, score: s._sum.amount ?? 0 };
    });
  }
  if (kind === "season") {
    const now = new Date();
    const season = opts.seasonId ? await prisma.season.findUnique({ where: { id: opts.seasonId } }) : await prisma.season.findFirst({ where: { active: true, startAt: { lte: now }, endAt: { gte: now } } });
    if (!season) return [];
    const rows = await prisma.seasonProgress.findMany({ where: { seasonId: season.id, user: { profile: visible } }, orderBy: { points: "desc" }, take: limit, include: { user: { include: { profile: { include: { house: true } } } } } });
    return rows.map((r, i) => ({ rank: i + 1, userId: r.userId, name: r.user.profile?.displayName || r.user.name.split(" ")[0], avatar: r.user.profile?.avatar, house: r.user.profile?.house?.name, houseColor: r.user.profile?.house?.color, score: r.points }));
  }
  // group boards
  const field = kind === "college" ? "collegeId" : kind === "batch" ? "batchId" : "houseId";
  const groups = await prisma.candidateProfile.groupBy({ by: [field], where: { [field]: { not: null }, user: { status: "ACTIVE" } }, _sum: { xp: true }, _count: { _all: true } });
  const names =
    kind === "college" ? await prisma.college.findMany() : kind === "batch" ? await prisma.batch.findMany() : await prisma.house.findMany({ where: { active: true } });
  const nameMap = new Map(names.map((n) => [n.id, n]));
  const normalise = kind === "house" ? (await getConfig("houses")).normaliseScores : true;
  return groups
    .filter((g) => nameMap.has(g[field] as string))
    .map((g) => {
      const total = g._sum.xp ?? 0;
      const members = g._count._all;
      const n = nameMap.get(g[field] as string)! as { id: string; name: string; color?: string };
      return { id: n.id, name: n.name, color: n.color, members, total, average: members ? Math.round(total / members) : 0, score: normalise ? (members ? Math.round(total / members) : 0) : total };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

export async function gameLeaderboard(gameId: string, limit = 25) {
  const game = await prisma.game.findUniqueOrThrow({ where: { id: gameId } });
  const higher = (game.scoring as { higherIsBetter?: boolean } | null)?.higherIsBetter !== false;
  const best = await prisma.gameResult.groupBy({
    by: ["userId"], where: { gameId, user: { profile: { showOnLeaderboard: true } } },
    _max: { score: true }, _min: { score: true },
  });
  const users = await prisma.user.findMany({ where: { id: { in: best.map((b) => b.userId) } }, include: { profile: { include: { house: true } } } });
  const map = new Map(users.map((u) => [u.id, u]));
  return best
    .map((b) => ({ userId: b.userId, score: (higher ? b._max.score : b._min.score) ?? 0 }))
    .sort((a, b) => (higher ? b.score - a.score : a.score - b.score))
    .slice(0, limit)
    .map((r, i) => {
      const u = map.get(r.userId)!;
      return { rank: i + 1, userId: r.userId, name: u.profile?.displayName || u.name.split(" ")[0], house: u.profile?.house?.name, houseColor: u.profile?.house?.color, avatar: u.profile?.avatar, score: r.score };
    });
}

// silence unused warning for reassignable set in hot reload
export const _resetEvaluating = () => { evaluating = new Set(); };
