import { prisma } from "./db";

const today = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/** Records an engagement signal. `oncePerDay` deduplicates per user/type/day. */
export async function logEngagement(userId: string, type: string, refId?: string, oncePerDay = false) {
  const day = today();
  if (oncePerDay) {
    const exists = await prisma.engagementEvent.findFirst({ where: { userId, type, day }, select: { id: true } });
    if (exists) return;
  }
  await prisma.engagementEvent.create({ data: { userId, type, refId, day } });
}
