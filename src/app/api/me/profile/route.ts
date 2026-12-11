import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { conflict, forbidden } from "@/lib/errors";

const schema = z.object({
  displayName: z.string().regex(/^[\w.-]{3,20}$/, "Use 3–20 letters, numbers, dots or dashes").optional(),
  bio: z.string().max(280).optional().nullable(),
  avatar: z.object({ emoji: z.string().max(8), color: z.string().regex(/^#[0-9a-f]{6}$/i), accessory: z.string().max(8).optional() }).optional(),
  showOnLeaderboard: z.boolean().optional(),
  profileTheme: z.string().nullable().optional(),
  notificationPrefs: z.object({ emailRecreational: z.boolean(), inAppCommunity: z.boolean() }).partial().optional(),
  squad: z.object({ interests: z.array(z.string().max(30)).max(8), games: z.array(z.string().max(40)).max(8), skills: z.array(z.string().max(30)).max(10), availability: z.string().max(40).optional(), lookingForTeam: z.boolean(), note: z.string().max(200).optional() }).optional(),
});

export const PATCH = route(async ({ req, actor }) => {
  const input = await body(req, schema);
  const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: actor.id } });
  if (input.displayName && input.displayName !== p.displayName) {
    const taken = await prisma.candidateProfile.findFirst({ where: { displayName: { equals: input.displayName, mode: "insensitive" }, userId: { not: actor.id } } });
    if (taken) throw conflict("That display name is taken");
  }
  if (input.profileTheme && !p.ownedItems.includes(input.profileTheme)) throw forbidden("Unlock this theme in the Rewards Vault first");
  if (input.avatar?.accessory) {
    const owned = await prisma.reward.findMany({ where: { id: { in: p.ownedItems }, category: "AVATAR" } });
    if (!owned.some((r) => r.name.includes(input.avatar!.accessory!))) throw forbidden("Unlock this accessory in the Rewards Vault first");
  }
  const { squad, ...rest } = input;
  await prisma.candidateProfile.update({ where: { userId: actor.id }, data: { ...rest, notificationPrefs: input.notificationPrefs ? { ...((p.notificationPrefs as object) ?? {}), ...input.notificationPrefs } : undefined } });
  if (squad) await prisma.squadProfile.upsert({ where: { userId: actor.id }, create: { userId: actor.id, ...squad }, update: squad });
  return { ok: true };
}, { roles: ["CANDIDATE"] });
