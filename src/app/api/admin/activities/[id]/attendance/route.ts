import { z } from "zod";
import { route, body } from "@/lib/api";
import { markAttendance, assertCanHost } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  await assertCanHost(params.id, actor);
  const { userIds, attended } = await body(req, z.object({ userIds: z.array(z.string()).min(1), attended: z.boolean() }));
  await markAttendance(params.id, userIds, attended, actor);
  return { ok: true };
}, { perm: ["activities.manage", "activities.host"] });
