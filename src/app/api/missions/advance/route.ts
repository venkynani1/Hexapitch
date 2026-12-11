import { z } from "zod";
import { route, body } from "@/lib/api";
import { advanceMission } from "@/lib/services/missions";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route(async ({ req, actor }) => {
  const { missionId, answer } = await body(req, z.object({ missionId: z.string(), answer: z.string().max(200).optional() }));
  await rateLimit(`mission:${actor.id}:${missionId}`, 15, 300);
  return advanceMission(missionId, actor.id, answer);
}, { roles: ["CANDIDATE"] });
