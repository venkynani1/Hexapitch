import type { Prisma } from "@prisma/client";
import { prisma, type Tx } from "./db";

export async function audit(
  actorId: string | null | undefined,
  action: string,
  entityType: string,
  entityId?: string | null,
  meta?: Prisma.InputJsonValue,
  subjectId?: string | null,
  db: Tx = prisma,
) {
  await db.auditLog.create({
    data: { actorId: actorId ?? null, action, entityType, entityId: entityId ?? null, meta, subjectId: subjectId ?? null },
  });
}
