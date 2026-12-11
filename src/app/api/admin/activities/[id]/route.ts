import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { activityInput, updateActivity } from "@/lib/services/activities";
import { audit } from "@/lib/audit";
import { badRequest } from "@/lib/errors";

export const PATCH = route<{ id: string }>(async ({ req, actor, params }) => updateActivity(params.id, await body(req, activityInput), actor), { perm: ["activities.manage"] });
export const DELETE = route<{ id: string }>(async ({ actor, params }) => {
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: params.id }, include: { _count: { select: { registrations: true } } } });
  if (a.status !== "DRAFT" && !a.isTemplate) throw badRequest("Only drafts and templates can be deleted — archive it instead");
  if (a._count.registrations) throw badRequest("This activity has registrations — archive it instead");
  await prisma.activity.delete({ where: { id: params.id } });
  await audit(actor.id, "activity.delete", "Activity", params.id, { title: a.title });
  return { ok: true };
}, { perm: ["activities.manage"] });
