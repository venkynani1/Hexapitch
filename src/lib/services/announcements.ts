import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, forbidden, notFound } from "../errors";
import { sendEmail } from "../email";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { audienceUserWhere, type Audience } from "./audience";
import { segmentUserIds, type Segment, SEGMENTS } from "./segments";

export const announcementInput = z.object({
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(5).max(10000),
  category: z.enum(["OFFICIAL", "RECREATIONAL"]),
  channels: z.array(z.enum(["IN_APP", "EMAIL"])).min(1),
  audience: z.object({
    batchIds: z.array(z.string()).optional(), collegeIds: z.array(z.string()).optional(), trackIds: z.array(z.string()).optional(),
    houseIds: z.array(z.string()).optional(), groupIds: z.array(z.string()).optional(), statuses: z.array(z.string()).optional(),
    userIds: z.array(z.string()).optional(), segment: z.enum(Object.keys(SEGMENTS) as [Segment]).optional(),
  }).default({}),
  scheduledAt: z.string().optional().nullable(),
  sendNow: z.boolean().default(false),
});

export async function resolveRecipients(a: Audience & { segment?: Segment }) {
  const base = audienceUserWhere(a, { includeInvited: a.segment === "NOT_ACTIVATED" || a.segment === "NEWLY_INVITED" });
  if (a.segment) return segmentUserIds(a.segment, base);
  return (await prisma.user.findMany({ where: base, select: { id: true } })).map((u) => u.id);
}

export async function createAnnouncement(input: z.infer<typeof announcementInput>, actor: Actor) {
  if (input.category === "OFFICIAL" && !actor.permissions.has("communications.official")) throw forbidden("Only authorised admins can send official onboarding communications");
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
  if (scheduledAt && scheduledAt < new Date() && !input.sendNow) throw badRequest("Schedule time must be in the future");
  const a = await prisma.announcement.create({
    data: { title: input.title, body: input.body, category: input.category, channels: input.channels, audience: input.audience as Prisma.InputJsonValue, scheduledAt, status: input.sendNow ? "DRAFT" : scheduledAt ? "SCHEDULED" : "DRAFT", createdById: actor.id },
  });
  await audit(actor.id, "announcement.create", "Announcement", a.id, { category: a.category });
  if (input.sendNow) return deliverAnnouncement(a.id, actor.id);
  return a;
}

export async function deliverAnnouncement(id: string, actorId?: string) {
  const claimed = await prisma.announcement.updateMany({ where: { id, status: { in: ["DRAFT", "SCHEDULED"] } }, data: { status: "SENT", sentAt: new Date() } });
  if (!claimed.count) throw badRequest("Already sent or cancelled");
  const a = await prisma.announcement.findUniqueOrThrow({ where: { id } });
  const ids = await resolveRecipients(a.audience as Audience & { segment?: Segment });
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, include: { profile: { select: { notificationPrefs: true } } } });
  const official = a.category === "OFFICIAL";
  await prisma.announcementReceipt.createMany({ data: users.map((u) => ({ announcementId: id, userId: u.id })), skipDuplicates: true });
  if (a.channels.includes("IN_APP")) {
    await prisma.notification.createMany({ data: users.map((u) => ({ userId: u.id, kind: "ANNOUNCEMENT", title: official ? `Official: ${a.title}` : a.title, body: a.body.slice(0, 160), link: `/app/notifications?announcement=${id}`, essential: official })) });
  }
  let emailed = 0;
  if (a.channels.includes("EMAIL")) {
    for (const u of users) {
      const prefs = (u.profile?.notificationPrefs ?? {}) as { emailRecreational?: boolean };
      if (!official && prefs.emailRecreational === false) continue;
      await sendEmail({ to: u.email, userId: u.id, templateKey: official ? "official" : "announcement", vars: { name: u.name.split(" ")[0], title: a.title, body: a.body, link: env.appUrl + "/app" }, announcementId: id });
      emailed++;
    }
  }
  await prisma.announcement.update({ where: { id }, data: { recipientCount: users.length } });
  await audit(actorId, "announcement.send", "Announcement", id, { recipients: users.length, emailed });
  return prisma.announcement.findUniqueOrThrow({ where: { id } });
}

export async function cancelAnnouncement(id: string, actor: Actor) {
  const r = await prisma.announcement.updateMany({ where: { id, status: { in: ["DRAFT", "SCHEDULED"] } }, data: { status: "CANCELLED" } });
  if (!r.count) throw notFound("Nothing to cancel");
  await audit(actor.id, "announcement.cancel", "Announcement", id);
}

export async function runScheduledAnnouncements() {
  const due = await prisma.announcement.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } } });
  for (const a of due) await deliverAnnouncement(a.id).catch(() => undefined);
  return due.length;
}

export async function markAnnouncementRead(announcementId: string, userId: string) {
  await prisma.announcementReceipt.updateMany({ where: { announcementId, userId, readAt: null }, data: { readAt: new Date() } });
}
