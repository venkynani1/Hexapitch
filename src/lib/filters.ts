import { prisma } from "./db";
import { daysAgo } from "./utils";
import type { Filters } from "./services/analytics";

export async function filterOptions() {
  const [batches, colleges, tracks, houses, locs] = await Promise.all([
    prisma.batch.findMany({ orderBy: { name: "asc" } }), prisma.college.findMany({ orderBy: { name: "asc" } }),
    prisma.track.findMany({ orderBy: { name: "asc" } }), prisma.house.findMany({ orderBy: { name: "asc" } }),
    prisma.candidateProfile.findMany({ where: { location: { not: null } }, distinct: ["location"], select: { location: true } }),
  ]);
  return { batches, colleges, tracks, houses, locations: locs.map((l) => l.location!).sort() };
}

export function parseFilters(sp: Record<string, string | undefined>): Filters {
  const range = Number(sp.range ?? 30);
  return { from: daysAgo(range), to: new Date(), batchId: sp.batchId, collegeId: sp.collegeId, trackId: sp.trackId, houseId: sp.houseId, location: sp.location };
}
