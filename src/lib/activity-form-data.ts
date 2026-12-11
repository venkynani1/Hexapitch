import { prisma } from "./db";

/** Everything the activity wizard needs for its pickers. */
export async function activityFormOptions() {
  const [batches, colleges, tracks, groups, houses, quizzes, games, rubrics, achievements, seasons, staff, activities] = await Promise.all([
    prisma.batch.findMany({ orderBy: { name: "asc" } }), prisma.college.findMany({ orderBy: { name: "asc" } }), prisma.track.findMany({ orderBy: { name: "asc" } }),
    prisma.candidateGroup.findMany({ orderBy: { name: "asc" } }), prisma.house.findMany({ where: { active: true } }),
    prisma.quiz.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true, mode: true } }), prisma.game.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, integrationMode: true } }),
    prisma.rubric.findMany({ orderBy: { name: "asc" } }), prisma.achievement.findMany({ where: { active: true }, orderBy: { name: "asc" } }), prisma.season.findMany({ orderBy: { startAt: "desc" } }),
    prisma.user.findMany({ where: { role: { in: ["SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"] }, status: "ACTIVE" }, select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
    prisma.activity.findMany({ where: { isTemplate: false, status: { not: "DRAFT" } }, select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return {
    batches, colleges, tracks, groups, houses: houses.map((h) => ({ id: h.id, name: h.name })),
    quizzes: quizzes.map((q) => ({ id: q.id, name: `${q.title} (${q.mode.toLowerCase()})` })), games: games.map((g) => ({ id: g.id, name: `${g.name} (${g.integrationMode.toLowerCase()})` })),
    rubrics: rubrics.map((r) => ({ id: r.id, name: r.name })), achievements: achievements.map((a) => ({ id: a.id, name: a.name })), seasons: seasons.map((s) => ({ id: s.id, name: s.name })),
    hosts: staff.filter((s) => s.role !== "EVALUATOR").map((s) => ({ id: s.id, name: s.name })), evaluators: staff.filter((s) => s.role === "EVALUATOR" || s.role !== "EVENT_HOST").map((s) => ({ id: s.id, name: s.name })),
    activities: activities.map((a) => ({ id: a.id, name: a.title })),
  };
}
export type ActivityFormOptions = Awaited<ReturnType<typeof activityFormOptions>>;
