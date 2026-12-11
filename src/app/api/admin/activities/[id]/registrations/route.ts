import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { audit } from "@/lib/audit";
import { assertCanHost, promoteWaitlist } from "@/lib/services/activities";

/** Host/admin removes a participant or adds candidates by email. */
export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  await assertCanHost(params.id, actor);
  const i = await body(req, z.object({ remove: z.array(z.string()).optional(), addEmails: z.array(z.string()).optional() }));
  if (i.remove?.length) {
    await prisma.registration.updateMany({ where: { activityId: params.id, userId: { in: i.remove } }, data: { status: "CANCELLED" } });
    await audit(actor.id, "activity.remove_participants", "Activity", params.id, { count: i.remove.length });
    await promoteWaitlist(params.id);
  }
  let added = 0;
  if (i.addEmails?.length) {
    const users = await prisma.user.findMany({ where: { email: { in: i.addEmails.map((e) => e.trim().toLowerCase()) }, role: "CANDIDATE" } });
    for (const u of users) {
      await prisma.registration.upsert({ where: { activityId_userId: { activityId: params.id, userId: u.id } }, create: { activityId: params.id, userId: u.id }, update: { status: "REGISTERED" } });
      added++;
    }
    await audit(actor.id, "activity.add_participants", "Activity", params.id, { count: added });
  }
  return { ok: true, added };
}, { perm: ["activities.manage", "activities.host"] });
