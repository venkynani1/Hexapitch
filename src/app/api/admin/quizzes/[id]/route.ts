import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { audit } from "@/lib/audit";
import { badRequest } from "@/lib/errors";

const schema = z.object({
  title: z.string().trim().min(2).max(120), description: z.string().max(1000).optional().nullable(),
  mode: z.enum(["CLASSIC", "SPEED", "TEAM", "SURVIVAL", "KNOCKOUT", "MYSTERY", "BOSS", "PRACTICE"]),
  settings: z.object({ randomizeQuestions: z.boolean(), randomizeOptions: z.boolean(), speedBonus: z.boolean(), showExplanations: z.boolean(), lives: z.number().int().min(1).max(10) }),
  questionIds: z.array(z.string()).max(100),
});

export const PATCH = route<{ id: string }>(async ({ req, actor, params }) => {
  const i = await body(req, schema);
  const live = await prisma.quizSession.count({ where: { quizId: params.id, status: { notIn: ["ENDED", "LOBBY"] } } });
  if (live) throw badRequest("A session of this quiz is running — edit it after the session ends");
  await prisma.$transaction([
    prisma.quizQuestion.deleteMany({ where: { quizId: params.id } }),
    prisma.quiz.update({ where: { id: params.id }, data: { title: i.title, description: i.description, mode: i.mode, settings: i.settings, questions: { create: i.questionIds.map((questionId, order) => ({ questionId, order })) } } }),
  ]);
  await audit(actor.id, "quiz.update", "Quiz", params.id);
  return { ok: true };
}, { perm: ["quizzes.manage"] });

export const DELETE = route<{ id: string }>(async ({ actor, params }) => {
  const used = await prisma.activity.count({ where: { quizId: params.id } });
  if (used) throw badRequest("This quiz is used by an activity");
  await prisma.quiz.delete({ where: { id: params.id } });
  await audit(actor.id, "quiz.delete", "Quiz", params.id);
  return { ok: true };
}, { perm: ["quizzes.manage"] });
