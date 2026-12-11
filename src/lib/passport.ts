import { prisma } from "./db";
import { candidateContext, journeyMilestones } from "./candidate";

export async function passportData(userId: string) {
  const ctx = await candidateContext(userId);
  const [regs, achievements, games, learning, submissions, certificates, seasons, milestones] = await Promise.all([
    prisma.registration.findMany({ where: { userId, attendedAt: { not: null } }, include: { activity: { select: { title: true, type: true, startAt: true } } }, orderBy: { attendedAt: "desc" } }),
    prisma.candidateAchievement.findMany({ where: { userId }, include: { achievement: true }, orderBy: { awardedAt: "desc" } }),
    prisma.gameResult.groupBy({ by: ["gameId"], where: { userId }, _count: { _all: true }, _max: { score: true } }),
    prisma.resourceCompletion.findMany({ where: { userId }, include: { resource: { select: { title: true } } }, orderBy: { completedAt: "desc" } }),
    prisma.submission.findMany({ where: { userId }, include: { activity: { select: { title: true, type: true } } } }),
    prisma.certificate.findMany({ where: { userId }, orderBy: { issuedAt: "desc" } }),
    prisma.seasonProgress.findMany({ where: { userId }, include: { season: true } }),
    journeyMilestones(userId),
  ]);
  const gameNames = new Map((await prisma.game.findMany({ where: { id: { in: games.map((g) => g.gameId) } } })).map((g) => [g.id, g.name]));
  return {
    ...ctx, milestones, achievements, certificates, seasons, submissions, learning,
    activities: regs.map((r) => ({ title: r.activity.title, type: r.activity.type, at: r.attendedAt!, rank: r.rank })),
    games: games.map((g) => ({ name: gameNames.get(g.gameId) ?? "Game", plays: g._count._all, best: g._max.score ?? 0 })),
  };
}
