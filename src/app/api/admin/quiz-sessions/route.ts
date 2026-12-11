import { z } from "zod";
import { route, body } from "@/lib/api";
import { createLiveSession } from "@/lib/services/quiz";

export const POST = route(async ({ req, actor }) => {
  const { quizId } = await body(req, z.object({ quizId: z.string() }));
  return createLiveSession(quizId, actor);
}, { perm: ["quizzes.manage"] });
