import { z } from "zod";
import { route, body } from "@/lib/api";
import { createThread } from "@/lib/services/community";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ communityId: z.string(), title: z.string().trim().min(3).max(140), body: z.string().trim().min(1).max(5000), kind: z.enum(["DISCUSSION", "POLL", "RECRUIT", "ANNOUNCEMENT"]).optional(), pollOptions: z.array(z.string().max(80)).max(6).optional() }));
  return createThread(actor, i);
});
