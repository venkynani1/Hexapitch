import { z } from "zod";
import { route, body } from "@/lib/api";
import { setScores, assertCanHost } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  await assertCanHost(params.id, actor);
  const { scores } = await body(req, z.object({ scores: z.array(z.object({ userId: z.string(), score: z.number() })) }));
  await setScores(params.id, scores, actor);
  return { ok: true };
}, { perm: ["activities.manage", "activities.host"] });
