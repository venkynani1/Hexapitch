import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { badRequest, forbidden } from "@/lib/errors";
import { revokeAllSessions } from "@/lib/auth";
import { sendActivation } from "@/lib/services/candidates";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { audit } from "@/lib/audit";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const i = await body(req, z.object({ action: z.enum(["update", "disable", "enable", "resend"]), role: z.enum(["SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"]).optional(), overrides: z.array(z.object({ permission: z.string(), granted: z.boolean() })).optional() }));
  const u = await prisma.user.findUniqueOrThrow({ where: { id: params.id } });
  if (u.role === "CANDIDATE") throw badRequest("Not an admin account");
  if (u.id === actor.id) throw badRequest("You can't change your own account here");
  if ((u.role === "SUPER_ADMIN" || i.role === "SUPER_ADMIN") && actor.role !== "SUPER_ADMIN") throw forbidden();
  if (i.action === "disable" && u.role === "SUPER_ADMIN" && (await prisma.user.count({ where: { role: "SUPER_ADMIN", status: "ACTIVE" } })) <= 1) throw badRequest("Keep at least one active Super Admin");
  switch (i.action) {
    case "update":
      await prisma.user.update({ where: { id: u.id }, data: { role: i.role } });
      await prisma.userPermission.deleteMany({ where: { userId: u.id } });
      await prisma.userPermission.createMany({ data: (i.overrides ?? []).filter((o) => (ALL_PERMISSIONS as string[]).includes(o.permission)).map((o) => ({ userId: u.id, ...o })) });
      await audit(actor.id, "admin.update", "User", u.id, { role: i.role, overrides: i.overrides }, u.id);
      return { ok: true };
    case "disable": await prisma.user.update({ where: { id: u.id }, data: { status: "DISABLED" } }); await revokeAllSessions(u.id); await audit(actor.id, "admin.disable", "User", u.id, undefined, u.id); return { ok: true };
    case "enable": await prisma.user.update({ where: { id: u.id }, data: { status: u.passwordHash ? "ACTIVE" : "INVITED" } }); await audit(actor.id, "admin.enable", "User", u.id, undefined, u.id); return { ok: true };
    case "resend": return sendActivation(u.id, actor.id);
  }
}, { perm: ["admins.manage"] });
