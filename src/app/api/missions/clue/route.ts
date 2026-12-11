import { z } from "zod";
import { route, body } from "@/lib/api";
import { submitClue } from "@/lib/services/missions";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route(async ({ req, actor }) => {
  const { clue } = await body(req, z.object({ clue: z.string().min(2).max(100) }));
  await rateLimit(`clue:${actor.id}`, 20, 600);
  return submitClue(actor.id, clue);
}, { roles: ["CANDIDATE"] });
