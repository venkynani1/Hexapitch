import { z } from "zod";
import { prisma } from "@/lib/db";
import { publicRoute, body, clientIp } from "@/lib/api";
import { createSession, validatePasswordStrength } from "@/lib/auth";
import { completeActivation } from "@/lib/services/candidates";
import { rateLimit } from "@/lib/rate-limit";
import { badRequest } from "@/lib/errors";
import { homeFor } from "@/lib/page-auth";

const schema = z.object({ token: z.string().min(10), password: z.string().max(200), consent: z.boolean().optional() });

export const POST = publicRoute(async ({ req }) => {
  await rateLimit(`activate:${clientIp(req)}`, 20, 600);
  const { token, password, consent } = await body(req, schema);
  const weak = validatePasswordStrength(password);
  if (weak) throw badRequest(weak);
  const user = await completeActivation(token, password);
  if (user.role === "CANDIDATE") {
    if (!consent) throw badRequest("Please accept the privacy notice");
    await prisma.candidateProfile.update({ where: { userId: user.id }, data: { consentAt: new Date() } });
  }
  await createSession(user.id);
  return { redirect: user.role === "CANDIDATE" ? "/app/welcome" : homeFor(user.role) };
});
