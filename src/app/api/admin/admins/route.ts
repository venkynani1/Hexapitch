import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { conflict, forbidden } from "@/lib/errors";
import { sendActivation } from "@/lib/services/candidates";
import { audit } from "@/lib/audit";

export const POST = route(async ({ req, actor }) => {
  const i = await body(req, z.object({ name: z.string().trim().min(2).max(100), email: z.string().email().transform((s) => s.toLowerCase()), role: z.enum(["SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"]) }));
  if (i.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") throw forbidden();
  if (await prisma.user.findUnique({ where: { email: i.email } })) throw conflict("An account with this email already exists");
  const u = await prisma.user.create({ data: { name: i.name, email: i.email, role: i.role, status: "INVITED" } });
  await audit(actor.id, "admin.invite", "User", u.id, { role: i.role }, u.id);
  return sendActivation(u.id, actor.id);
}, { perm: ["admins.manage"] });
