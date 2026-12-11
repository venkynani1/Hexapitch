import { z } from "zod";
import { prisma } from "@/lib/db";
import { publicRoute, body, clientIp } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { sendActivation } from "@/lib/services/candidates";

export const POST = publicRoute(async ({ req }) => {
  const { email } = await body(req, z.object({ email: z.string().email().transform((s) => s.toLowerCase().trim()) }));
  await rateLimit(`forgot:${clientIp(req)}`, 5, 900);
  await rateLimit(`forgot:${email}`, 3, 3600);
  const user = await prisma.user.findUnique({ where: { email } });
  // Same response whether or not the account exists (no account enumeration).
  if (user && user.status === "ACTIVE") await sendActivation(user.id, undefined, "RESET");
  return { ok: true };
});
