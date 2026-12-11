import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { approve } from "@/lib/services/ai";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const i = await body(req, z.object({ action: z.enum(["approve", "discard"]), output: z.any().optional(), bankId: z.string().optional() }));
  if (i.action === "discard") { await prisma.aiGeneration.update({ where: { id: params.id }, data: { status: "DISCARDED" } }); return { ok: true }; }
  return approve(params.id, i.output, actor, { bankId: i.bankId });
}, { perm: ["ai.use"] });
