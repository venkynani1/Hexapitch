import { z } from "zod";
import { route, body } from "@/lib/api";
import { joinSession } from "@/lib/services/quiz";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route(async ({ req, actor }) => {
  const { code } = await body(req, z.object({ code: z.string().min(4).max(10) }));
  await rateLimit(`quizjoin:${actor.id}`, 20, 60);
  return joinSession(code, actor.id);
}, { roles: ["CANDIDATE"] });
