import { z } from "zod";
import { ActivityStatus } from "@prisma/client";
import { route, body } from "@/lib/api";
import { transitionActivity, assertCanHost } from "@/lib/services/activities";
import { forbidden } from "@/lib/errors";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { to } = await body(req, z.object({ to: z.nativeEnum(ActivityStatus) }));
  // Hosts may start/complete their own events; everything else needs activities.manage
  if (!actor.permissions.has("activities.manage")) {
    if (!["LIVE", "COMPLETED"].includes(to)) throw forbidden();
    await assertCanHost(params.id, actor);
  }
  return transitionActivity(params.id, to, actor);
}, { perm: ["activities.manage", "activities.host"] });
