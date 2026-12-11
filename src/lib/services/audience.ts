import type { Prisma } from "@prisma/client";

export type Audience = {
  batchIds?: string[];
  collegeIds?: string[];
  trackIds?: string[];
  houseIds?: string[];
  groupIds?: string[];
  userIds?: string[];
  statuses?: string[];
  segment?: string;
};

/** Prisma filter for candidate users matching an audience (empty audience = all active candidates). */
export function audienceUserWhere(a: Audience | null | undefined, opts: { includeInvited?: boolean } = {}): Prisma.UserWhereInput {
  const profile: Prisma.CandidateProfileWhereInput = {};
  if (a?.batchIds?.length) profile.batchId = { in: a.batchIds };
  if (a?.collegeIds?.length) profile.collegeId = { in: a.collegeIds };
  if (a?.trackIds?.length) profile.trackId = { in: a.trackIds };
  if (a?.houseIds?.length) profile.houseId = { in: a.houseIds };
  if (a?.statuses?.length) profile.onboardingStatus = { in: a.statuses as never };
  const where: Prisma.UserWhereInput = {
    role: "CANDIDATE",
    status: opts.includeInvited ? { in: ["ACTIVE", "INVITED"] } : "ACTIVE",
    profile: { is: profile },
  };
  const and: Prisma.UserWhereInput[] = [];
  if (a?.groupIds?.length) and.push({ groupMemberships: { some: { groupId: { in: a.groupIds } } } });
  if (a?.userIds?.length) and.push({ id: { in: a.userIds } });
  if (and.length) where.AND = and;
  return where;
}

type ProfileLike = { batchId: string | null; collegeId: string | null; trackId: string | null; houseId: string | null };

export function matchesAudience(p: ProfileLike, a: Audience | null | undefined, groupIds: string[] = []) {
  if (!a) return true;
  if (a.batchIds?.length && !a.batchIds.includes(p.batchId ?? "")) return false;
  if (a.collegeIds?.length && !a.collegeIds.includes(p.collegeId ?? "")) return false;
  if (a.trackIds?.length && !a.trackIds.includes(p.trackId ?? "")) return false;
  if (a.houseIds?.length && !a.houseIds.includes(p.houseId ?? "")) return false;
  if (a.groupIds?.length && !a.groupIds.some((g) => groupIds.includes(g))) return false;
  return true;
}
