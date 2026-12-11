import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { getConfig } from "../config";
import { daysAgo } from "../utils";

export const SEGMENTS = {
  NEWLY_INVITED: "Newly invited (last 7 days, not activated)",
  NOT_ACTIVATED: "Not yet activated",
  RECENTLY_ACTIVATED: "Recently activated (last 7 days)",
  HIGHLY_ENGAGED: "Highly engaged",
  OCCASIONALLY_ACTIVE: "Occasionally active",
  INACTIVE: "Inactive for the configured period",
} as const;
export type Segment = keyof typeof SEGMENTS;

/** Returns user IDs in a segment. Segments describe engagement only — never offer or onboarding likelihood. */
export async function segmentUserIds(seg: Segment, base: Prisma.UserWhereInput = {}): Promise<string[]> {
  const cfg = await getConfig("engagement");
  const where: Prisma.UserWhereInput = { role: "CANDIDATE", ...base };
  if (seg === "NEWLY_INVITED") return ids(await prisma.user.findMany({ where: { ...where, status: "INVITED", createdAt: { gte: daysAgo(7) } }, select: { id: true } }));
  if (seg === "NOT_ACTIVATED") return ids(await prisma.user.findMany({ where: { ...where, status: "INVITED" }, select: { id: true } }));
  if (seg === "RECENTLY_ACTIVATED") {
    const logs = await prisma.auditLog.findMany({ where: { action: "account.activate", createdAt: { gte: daysAgo(7) } }, select: { subjectId: true } });
    return ids(await prisma.user.findMany({ where: { ...where, status: "ACTIVE", id: { in: logs.map((l) => l.subjectId!).filter(Boolean) } }, select: { id: true } }));
  }
  const active = await prisma.user.findMany({ where: { ...where, status: "ACTIVE" }, select: { id: true, lastActiveAt: true } });
  if (seg === "INACTIVE") return active.filter((u) => !u.lastActiveAt || u.lastActiveAt < daysAgo(cfg.inactiveDays)).map((u) => u.id);
  const counts = await prisma.engagementEvent.groupBy({ by: ["userId"], where: { day: { gte: daysAgo(7) }, type: { not: "ACTIVE" } }, _count: { _all: true } });
  const map = new Map(counts.map((c) => [c.userId, c._count._all]));
  if (seg === "HIGHLY_ENGAGED") return active.filter((u) => (map.get(u.id) ?? 0) >= cfg.highlyEngagedEventsPerWeek).map((u) => u.id);
  return active.filter((u) => {
    const n = map.get(u.id) ?? 0;
    return n < cfg.highlyEngagedEventsPerWeek && u.lastActiveAt && u.lastActiveAt >= daysAgo(cfg.inactiveDays);
  }).map((u) => u.id);
}

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

export async function segmentCounts() {
  const out: Record<string, number> = {};
  for (const k of Object.keys(SEGMENTS) as Segment[]) out[k] = (await segmentUserIds(k)).length;
  return out;
}
