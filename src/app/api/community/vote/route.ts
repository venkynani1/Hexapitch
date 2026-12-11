import { z } from "zod";
import { route, body } from "@/lib/api";
import { vote } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ threadId: z.string(), option: z.number().int().min(0) }));
  await vote(actor, i.threadId, i.option);
  return { ok: true };
});
