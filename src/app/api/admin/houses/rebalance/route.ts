import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { pickBalancedHouse } from "@/lib/services/candidates";
import { audit } from "@/lib/audit";

export const POST = route(async ({ actor }) => {
  const none = await prisma.candidateProfile.findMany({ where: { houseId: null }, select: { userId: true } });
  for (const p of none) await prisma.candidateProfile.update({ where: { userId: p.userId }, data: { houseId: await pickBalancedHouse() } });
  await audit(actor.id, "houses.place_unassigned", "House", null, { count: none.length });
  return { placed: none.length };
}, { perm: ["houses.manage"] });
