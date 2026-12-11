import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { newWebhookSecret } from "@/lib/services/games";
import { audit } from "@/lib/audit";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  await prisma.game.update({ where: { id: params.id }, data: { webhookSecret: newWebhookSecret() } });
  await audit(actor.id, "game.rotate_secret", "Game", params.id);
  return { ok: true };
}, { perm: ["games.manage"] });
