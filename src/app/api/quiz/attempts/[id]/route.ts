import { z } from "zod";
import { route, body } from "@/lib/api";
import { submitAttempt } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { answers } = await body(req, z.object({ answers: z.record(z.string(), z.any()) }));
  return submitAttempt(params.id, actor.id, answers);
}, { roles: ["CANDIDATE"] });
