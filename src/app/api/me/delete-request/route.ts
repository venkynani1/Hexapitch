import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { audit } from "@/lib/audit";

export const POST = route(async ({ actor }) => {
  await prisma.candidateProfile.update({ where: { userId: actor.id }, data: { deletionRequestedAt: new Date() } });
  await audit(actor.id, "privacy.deletion_requested", "User", actor.id, undefined, actor.id);
  return { ok: true };
}, { roles: ["CANDIDATE"] });
