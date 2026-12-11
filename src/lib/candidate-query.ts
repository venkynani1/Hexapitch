import type { Prisma } from "@prisma/client";

export type CandidateQuery = { q?: string; status?: string; account?: string; batchId?: string; collegeId?: string; trackId?: string; houseId?: string; groupId?: string; page?: string };

export function candidateWhere(f: CandidateQuery): Prisma.UserWhereInput {
  const profile: Prisma.CandidateProfileWhereInput = {};
  if (f.status) profile.onboardingStatus = f.status as never;
  if (f.batchId) profile.batchId = f.batchId;
  if (f.collegeId) profile.collegeId = f.collegeId;
  if (f.trackId) profile.trackId = f.trackId;
  if (f.houseId) profile.houseId = f.houseId;
  const where: Prisma.UserWhereInput = { role: "CANDIDATE", profile: { is: profile } };
  if (f.account) where.status = f.account as never;
  if (f.groupId) where.groupMemberships = { some: { groupId: f.groupId } };
  if (f.q) where.OR = [{ name: { contains: f.q, mode: "insensitive" } }, { email: { contains: f.q, mode: "insensitive" } }, { profile: { candidateCode: { contains: f.q, mode: "insensitive" } } }, { profile: { displayName: { contains: f.q, mode: "insensitive" } } }];
  return where;
}
