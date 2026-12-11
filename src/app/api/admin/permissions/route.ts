import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { audit } from "@/lib/audit";

export const POST = route(async ({ req, actor }) => {
  const { matrix } = await body(req, z.object({ matrix: z.record(z.enum(["ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"]), z.array(z.string())) }));
  await prisma.$transaction(async (tx) => {
    for (const [role, perms] of Object.entries(matrix)) {
      await tx.rolePermission.deleteMany({ where: { role: role as never } });
      await tx.rolePermission.createMany({ data: perms.filter((p) => (ALL_PERMISSIONS as string[]).includes(p)).map((permission) => ({ role: role as never, permission })) });
    }
  });
  await audit(actor.id, "permissions.update", "RolePermission", null, matrix);
  return { ok: true };
}, { perm: ["permissions.manage"] });
