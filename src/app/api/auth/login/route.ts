import { z } from "zod";
import { prisma } from "@/lib/db";
import { publicRoute, body, clientIp } from "@/lib/api";
import { createSession, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getConfig } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { logEngagement } from "@/lib/engagement";
import { touchStreak } from "@/lib/services/gamification";
import { homeFor } from "@/lib/page-auth";

const schema = z.object({ email: z.string().email().transform((s) => s.toLowerCase().trim()), password: z.string().min(1).max(200) });

export const POST = publicRoute(async ({ req }) => {
  const { email, password } = await body(req, schema);
  await rateLimit(`login:ip:${clientIp(req)}`, 30, 300);
  await rateLimit(`login:email:${email}`, 10, 300);
  const cfg = await getConfig("auth");
  const user = await prisma.user.findUnique({ where: { email } });
  const fail = new AppError(401, "Email or password is incorrect", "INVALID_CREDENTIALS");
  if (!user || !user.passwordHash) throw fail;
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new AppError(423, "Too many attempts. Try again in a few minutes or reset your password.", "LOCKED");
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await prisma.user.update({ where: { id: user.id }, data: { failedLogins: failed, lockedUntil: failed >= cfg.maxFailedLogins ? new Date(Date.now() + cfg.lockMinutes * 60_000) : null } });
    throw fail;
  }
  if (user.status === "DISABLED") throw new AppError(403, "This account is deactivated. Contact the Segue engagement team.", "DISABLED");
  if (user.accountExpiresAt && user.accountExpiresAt < new Date()) throw new AppError(403, "This account has expired.", "EXPIRED");
  if (user.status === "INVITED" && !user.mustResetPassword) throw new AppError(403, "Activate your account from the invitation email first.", "NOT_ACTIVATED");
  await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date(), status: user.mustResetPassword ? "ACTIVE" : user.status } });
  await createSession(user.id);
  await audit(user.id, "auth.login", "User", user.id, { ip: clientIp(req) });
  if (user.role === "CANDIDATE") {
    await logEngagement(user.id, "LOGIN", undefined, true);
    await touchStreak(user.id);
  }
  return { redirect: user.mustResetPassword ? "/change-password" : homeFor(user.role) };
});
