import { z } from "zod";
import { route, body } from "@/lib/api";
import { decideRedemption } from "@/lib/services/rewards";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { decision, note } = await body(req, z.object({ decision: z.enum(["APPROVE", "REJECT", "FULFIL"]), note: z.string().max(300).optional() }));
  await decideRedemption(params.id, decision, actor, note);
  return { ok: true };
}, { perm: ["rewards.approve"] });
