import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { grantRewards, evaluateAchievements } from "./gamification";
import { recordParticipation, ACTIVITY_TYPE_META } from "./activities";
import { logEngagement } from "../engagement";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { notify } from "./notify";

export async function completeResource(resourceId: string, userId: string) {
  const r = await prisma.learningResource.findUnique({ where: { id: resourceId } });
  if (!r || !r.published) throw notFound();
  const ins = await prisma.resourceCompletion.createMany({ data: [{ resourceId, userId }], skipDuplicates: true });
  if (ins.count) {
    await logEngagement(userId, "LEARN", resourceId);
    await grantRewards({ userId, xp: r.xpReward, reason: `Learned: ${r.title}`, sourceType: "LEARNING", sourceId: r.id, key: `learn:${r.id}:${userId}` });
  }
  return { completed: true };
}

export const submissionInput = z.object({
  title: z.string().trim().min(2).max(140),
  text: z.string().max(20000).optional().nullable(),
  links: z.array(z.object({ kind: z.enum(["GITHUB", "VIDEO", "URL", "SLIDES"]), url: z.string().url() })).max(6).default([]),
  fileId: z.string().optional().nullable(),
});

export async function submitEntry(activityId: string, userId: string, input: z.infer<typeof submissionInput>) {
  const a = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!a) throw notFound();
  if (!ACTIVITY_TYPE_META[a.type].submission) throw badRequest("This activity doesn't take submissions");
  if (!["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE"].includes(a.status)) throw badRequest("Submissions are closed");
  if (a.endAt && a.endAt < new Date()) throw badRequest("The submission deadline has passed");
  const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (a.registrationRequired && (!reg || reg.status !== "REGISTERED")) throw forbidden("Register for this activity first");
  if (a.type === "VIDEO_SUBMISSION" && !input.links.some((l) => l.kind === "VIDEO")) throw badRequest("Add a video link");
  if (a.type === "CODING_CHALLENGE" && !input.links.some((l) => l.kind === "GITHUB") && !input.text) throw badRequest("Add a GitHub link or paste your solution");
  if (!input.text && !input.links.length && !input.fileId) throw badRequest("Add a file, link or written response");
  const existing = await prisma.submission.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (existing && existing.status !== "SUBMITTED") throw conflict("Your submission is already under review");
  const data = { title: input.title, text: input.text ?? null, links: input.links as Prisma.InputJsonValue, fileId: input.fileId ?? null, teamId: reg?.teamId ?? null };
  const s = existing ? await prisma.submission.update({ where: { id: existing.id }, data }) : await prisma.submission.create({ data: { ...data, activityId, userId } });
  await recordParticipation(activityId, userId);
  await evaluateAchievements(userId);
  return s;
}

export type Criterion = { key: string; label: string; max: number; weight: number };

export async function assertEvaluator(activityId: string, actor: Actor) {
  if (actor.permissions.has("evaluations.manage")) return;
  const s = await prisma.activityStaff.findFirst({ where: { activityId, userId: actor.id, role: "EVALUATOR" } });
  if (!s) throw forbidden("You are not assigned to evaluate this activity");
}

export async function saveEvaluation(submissionId: string, actor: Actor, input: { scores: Record<string, number>; feedback?: string; submit: boolean }) {
  const sub = await prisma.submission.findUnique({ where: { id: submissionId }, include: { activity: { include: { rubric: true } } } });
  if (!sub) throw notFound();
  await assertEvaluator(sub.activityId, actor);
  if (sub.activity.resultsPublishedAt) throw badRequest("Results are already published");
  const criteria = (sub.activity.rubric?.criteria ?? []) as Criterion[];
  if (!criteria.length) throw badRequest("This activity has no rubric");
  const existing = await prisma.evaluation.findUnique({ where: { submissionId_evaluatorId: { submissionId, evaluatorId: actor.id } } });
  if (existing?.status === "SUBMITTED") throw conflict("You already submitted this evaluation");
  for (const c of criteria) {
    const v = input.scores[c.key];
    if (input.submit && (v == null || Number.isNaN(v))) throw badRequest(`Score "${c.label}"`);
    if (v != null && (v < 0 || v > c.max)) throw badRequest(`"${c.label}" must be between 0 and ${c.max}`);
  }
  const wsum = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  const total = Math.round((criteria.reduce((a, c) => a + ((input.scores[c.key] ?? 0) / c.max) * c.weight, 0) / wsum) * 1000) / 10;
  const ev = await prisma.evaluation.upsert({
    where: { submissionId_evaluatorId: { submissionId, evaluatorId: actor.id } },
    create: { submissionId, evaluatorId: actor.id, scores: input.scores, total, feedback: input.feedback, status: input.submit ? "SUBMITTED" : "DRAFT", submittedAt: input.submit ? new Date() : null },
    update: { scores: input.scores, total, feedback: input.feedback, status: input.submit ? "SUBMITTED" : "DRAFT", submittedAt: input.submit ? new Date() : null },
  });
  if (sub.status === "SUBMITTED") await prisma.submission.update({ where: { id: submissionId }, data: { status: "UNDER_REVIEW" } });
  if (input.submit) await audit(actor.id, "evaluation.submit", "Submission", submissionId, { total });
  return ev;
}

/** Averages submitted evaluations per submission and writes the score onto the registration for ranking. */
export async function consolidateScores(activityId: string, actor: Actor) {
  const subs = await prisma.submission.findMany({ where: { activityId }, include: { evaluations: { where: { status: "SUBMITTED" } } } });
  let scored = 0, pending = 0;
  for (const s of subs) {
    if (!s.evaluations.length) { pending++; continue; }
    const avg = Math.round((s.evaluations.reduce((a, e) => a + e.total, 0) / s.evaluations.length) * 10) / 10;
    await prisma.submission.update({ where: { id: s.id }, data: { finalScore: avg, status: "SCORED" } });
    await prisma.registration.updateMany({ where: { activityId, userId: s.userId }, data: { score: avg, attendedAt: new Date() } });
    scored++;
  }
  await audit(actor.id, "evaluation.consolidate", "Activity", activityId, { scored, pending });
  return { scored, pending };
}

export async function notifyEvaluators(activityId: string) {
  const staff = await prisma.activityStaff.findMany({ where: { activityId, role: "EVALUATOR" } });
  await notify(staff.map((s) => s.userId), { kind: "ACTIVITY", title: "Submissions are ready for review", link: `/admin/evaluations/${activityId}` });
}
