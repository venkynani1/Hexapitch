import { z } from "zod";
import { route, body } from "@/lib/api";
import { blockUser } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ userId: z.string(), block: z.boolean() }));
  await blockUser(actor, i.userId, i.block);
  return { ok: true };
});
