import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { deliverAnnouncement } from "@/lib/services/announcements";
import { forbidden } from "@/lib/errors";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  const a = await prisma.announcement.findUniqueOrThrow({ where: { id: params.id } });
  if (a.category === "OFFICIAL" && !actor.permissions.has("communications.official")) throw forbidden();
  return deliverAnnouncement(params.id, actor.id);
}, { perm: ["communications.send"] });
