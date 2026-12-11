import { z } from "zod";
import { route, body } from "@/lib/api";
import { submitLiveAnswer } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { questionId, answer } = await body(req, z.object({ questionId: z.string(), answer: z.any() }));
  return submitLiveAnswer(params.id, actor.id, questionId, answer);
}, { roles: ["CANDIDATE"] });
