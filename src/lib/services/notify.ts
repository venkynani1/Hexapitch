import { prisma, type Tx } from "../db";

export async function notify(
  userId: string | string[],
  n: { kind: string; title: string; body?: string; link?: string; essential?: boolean },
  db: Tx = prisma,
) {
  const ids = Array.isArray(userId) ? userId : [userId];
  if (!ids.length) return;
  await db.notification.createMany({ data: ids.map((id) => ({ userId: id, ...n })) });
}
