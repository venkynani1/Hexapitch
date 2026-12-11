import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { markAnnouncementRead } from "@/lib/services/announcements";

export const POST = route(async ({ req, actor }) => {
  const { ids, all, announcementId } = await body(req, z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional(), announcementId: z.string().optional() }));
  await prisma.notification.updateMany({ where: { userId: actor.id, readAt: null, ...(all ? {} : { id: { in: ids ?? [] } }) }, data: { readAt: new Date() } });
  if (announcementId) await markAnnouncementRead(announcementId, actor.id);
  if (all) await prisma.announcementReceipt.updateMany({ where: { userId: actor.id, readAt: null }, data: { readAt: new Date() } });
  return { ok: true };
});
