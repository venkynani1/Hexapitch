import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { getConfig } from "@/lib/config";
import { conflict } from "@/lib/errors";
import { grantRewards } from "@/lib/services/gamification";
import { audit } from "@/lib/audit";

const schema = z.object({
  displayName: z.string().regex(/^[\w.-]{3,20}$/, "Use 3–20 letters, numbers, dots or dashes"),
  avatar: z.object({ emoji: z.string().max(8), color: z.string().regex(/^#[0-9a-f]{6}$/i) }),
});

export const POST = route(async ({ req, actor }) => {
  const input = await body(req, schema);
  const taken = await prisma.candidateProfile.findFirst({ where: { displayName: { equals: input.displayName, mode: "insensitive" }, userId: { not: actor.id } } });
  if (taken) throw conflict("That display name is taken — try another");
  const p = await prisma.candidateProfile.update({ where: { userId: actor.id }, data: { displayName: input.displayName, avatar: input.avatar, welcomeCompletedAt: new Date() } });
  const eng = await getConfig("engagement");
  await grantRewards({ userId: actor.id, xp: eng.welcomeXp, coins: eng.welcomeCoins, reason: "Completed welcome journey", sourceType: "WELCOME", key: `welcome:${actor.id}` });
  await audit(actor.id, "candidate.welcome", "User", actor.id, undefined, actor.id);
  return { ok: true, profileId: p.id };
}, { roles: ["CANDIDATE"] });
