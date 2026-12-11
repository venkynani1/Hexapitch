import { z } from "zod";
import { route, body } from "@/lib/api";
import { joinTeam } from "@/lib/services/activities";

export const POST = route(async ({ req, actor }) => {
  const { code } = await body(req, z.object({ code: z.string().min(4).max(12) }));
  const t = await joinTeam(code, actor.id);
  return { teamId: t.id, activityId: t.activityId };
}, { roles: ["CANDIDATE"] });
