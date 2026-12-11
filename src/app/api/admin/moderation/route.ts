import { z } from "zod";
import { route, body } from "@/lib/api";
import { moderate } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ action: z.enum(["remove", "restore", "lock", "unlock", "pin", "unpin", "restrict", "unrestrict", "dismiss", "resolve"]), reportId: z.string().optional(), targetType: z.string().optional(), targetId: z.string().optional(), days: z.number().int().min(1).max(365).optional(), note: z.string().max(300).optional() }));
  await moderate(actor, i);
  return { ok: true };
}, { perm: ["community.moderate"] });
