import { z } from "zod";
import { route, body } from "@/lib/api";
import { report } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ targetType: z.enum(["THREAD", "POST", "USER"]), targetId: z.string(), reason: z.string().min(1).max(500) }));
  await report(actor, i.targetType, i.targetId, i.reason);
  return { ok: true };
});
