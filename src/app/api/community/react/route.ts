import { z } from "zod";
import { route, body } from "@/lib/api";
import { toggleReaction } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ targetType: z.enum(["THREAD", "POST"]), targetId: z.string(), emoji: z.string().max(8) }));
  await toggleReaction(actor, i.targetType, i.targetId, i.emoji);
  return { ok: true };
});
