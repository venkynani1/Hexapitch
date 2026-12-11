import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { xlsxResponse } from "@/lib/xlsx";
import { candidateWhere } from "@/lib/services/analytics";
import { parseFilters } from "@/lib/filters";

export const GET = route(async ({ req }) => {
  const f = parseFilters(Object.fromEntries(req.nextUrl.searchParams.entries()));
  const users = await prisma.user.findMany({ where: candidateWhere(f), include: { profile: { include: { batch: true, college: true, track: true, house: true } }, _count: { select: { registrations: true, resourceCompletions: true, posts: true, threads: true, gameResults: true } } } });
  const attended = await prisma.registration.groupBy({ by: ["userId"], where: { attendedAt: { not: null } }, _count: { _all: true } });
  const att = new Map(attended.map((a) => [a.userId, a._count._all]));
  return xlsxResponse("engagement-summary", [{ name: "Engagement", columns: ["Name", "Email", "Batch", "College", "Track", "House", "Account", "Last active", "Registrations", "Attended", "Games", "Learning", "Community posts", "XP", "Level XP note"],
    rows: users.map((u) => [u.name, u.email, u.profile?.batch?.name, u.profile?.college?.name, u.profile?.track?.name, u.profile?.house?.name, u.status, u.lastActiveAt, u._count.registrations, att.get(u.id) ?? 0, u._count.gameResults, u._count.resourceCompletions, u._count.posts + u._count.threads, u.profile?.xp, "Recreational — not an assessment"]) }]);
}, { perm: ["analytics.view"] });
