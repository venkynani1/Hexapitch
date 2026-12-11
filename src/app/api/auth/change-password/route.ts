import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { hashPassword, revokeAllSessions, createSession, validatePasswordStrength, verifyPassword } from "@/lib/auth";
import { badRequest } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { homeFor } from "@/lib/page-auth";

export const POST = route(async ({ req, actor }) => {
  const { password, currentPassword } = await body(req, z.object({ password: z.string().max(200), currentPassword: z.string().optional() }));
  const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
  if (!currentPassword || !user.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) throw badRequest("Current password is incorrect");
  const weak = validatePasswordStrength(password);
  if (weak) throw badRequest(weak);
  await prisma.user.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(password), mustResetPassword: false, status: "ACTIVE" } });
  if (user.role === "CANDIDATE") await prisma.candidateProfile.updateMany({ where: { userId: user.id, onboardingStatus: "INVITED" }, data: { onboardingStatus: "ACCOUNT_ACTIVATED", consentAt: new Date() } });
  await revokeAllSessions(actor.id);
  await createSession(actor.id);
  await audit(actor.id, "password.change", "User", actor.id, undefined, actor.id);
  return { redirect: user.role === "CANDIDATE" ? "/app/welcome" : homeFor(user.role) };
}, { allowPasswordReset: true });
