import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { audit } from "@/lib/audit";

const quizSchema = z.object({
  title: z.string().trim().min(2).max(120), description: z.string().max(1000).optional().nullable(),
  mode: z.enum(["CLASSIC", "SPEED", "TEAM", "SURVIVAL", "KNOCKOUT", "MYSTERY", "BOSS", "PRACTICE"]),
  settings: z.object({ randomizeQuestions: z.boolean().default(false), randomizeOptions: z.boolean().default(true), speedBonus: z.boolean().default(true), showExplanations: z.boolean().default(true), lives: z.number().int().min(1).max(10).default(3) }),
  questionIds: z.array(z.string()).max(100),
});

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, quizSchema);
  const q = await prisma.quiz.create({ data: { title: i.title, description: i.description, mode: i.mode, settings: i.settings, createdById: actor.id, questions: { create: i.questionIds.map((questionId, order) => ({ questionId, order })) } } });
  await audit(actor.id, "quiz.create", "Quiz", q.id);
  return q;
}, { perm: ["quizzes.manage"] });
