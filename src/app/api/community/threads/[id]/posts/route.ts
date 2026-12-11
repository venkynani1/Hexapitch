import { z } from "zod";
import { route, body } from "@/lib/api";
import { reply } from "@/lib/services/community";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { body: text } = await body(req, z.object({ body: z.string().trim().min(1).max(3000) }));
  return reply(actor, params.id, text);
});
