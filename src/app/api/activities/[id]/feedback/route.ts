import { z } from "zod";
import { route, body } from "@/lib/api";
import { submitFeedback } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { rating, comment } = await body(req, z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() }));
  return submitFeedback(params.id, actor.id, rating, comment);
}, { roles: ["CANDIDATE"] });
