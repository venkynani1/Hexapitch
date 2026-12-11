import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { audit } from "@/lib/audit";
import { conflict, forbidden } from "@/lib/errors";
import { setOnboardingStatus } from "@/lib/services/candidates";

const schema = z.object({
  name: z.string().trim().min(2).max(100), candidateCode: z.string().trim().max(40), batchId: z.string(), collegeId: z.string(), trackId: z.string(), houseId: z.string(),
  location: z.string().max(80), offerCategory: z.string().max(60), graduationYear: z.string().regex(/^(\d{4})?$/), onboardingStatus: z.string(),
  expectedOnboardingDate: z.string(), onboardingDateConfirmed: z.boolean(), tags: z.string(),
});

export const PATCH = route<{ id: string }>(async ({ req, actor, params }) => {
  const v = await body(req, schema);
  const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: params.id } });
  const canEdit = actor.permissions.has("candidates.manage");
  const canStatus = actor.permissions.has("candidates.status");
  if (!canEdit && !canStatus) throw forbidden();
  if (canEdit) {
    if (v.candidateCode) {
      const dup = await prisma.candidateProfile.findFirst({ where: { candidateCode: v.candidateCode, userId: { not: params.id } } });
      if (dup) throw conflict("That candidate ID is already used");
    }
    await prisma.user.update({ where: { id: params.id }, data: { name: v.name } });
    await prisma.candidateProfile.update({ where: { userId: params.id }, data: {
      candidateCode: v.candidateCode || null, batchId: v.batchId || null, collegeId: v.collegeId || null, trackId: v.trackId || null, houseId: v.houseId || null,
      location: v.location || null, offerCategory: v.offerCategory || null, graduationYear: v.graduationYear ? Number(v.graduationYear) : null, tags: v.tags.split(",").map((t) => t.trim()).filter(Boolean),
    } });
    await audit(actor.id, "candidate.update", "User", params.id, undefined, params.id);
  }
  if (canStatus) {
    if (v.onboardingStatus !== p.onboardingStatus) await setOnboardingStatus([params.id], v.onboardingStatus as never, actor.id);
    const date = v.expectedOnboardingDate ? new Date(v.expectedOnboardingDate) : null;
    if (date?.getTime() !== p.expectedOnboardingDate?.getTime() || v.onboardingDateConfirmed !== p.onboardingDateConfirmed) {
      await prisma.candidateProfile.update({ where: { userId: params.id }, data: { expectedOnboardingDate: date, onboardingDateConfirmed: !!date && v.onboardingDateConfirmed } });
      await audit(actor.id, "candidate.onboarding_date", "User", params.id, { date: v.expectedOnboardingDate, confirmed: v.onboardingDateConfirmed }, params.id);
    }
  }
  return { ok: true };
}, { perm: ["candidates.manage", "candidates.status"] });
