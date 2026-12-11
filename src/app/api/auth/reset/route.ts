import { z } from "zod";
import { publicRoute, body, clientIp } from "@/lib/api";
import { createSession, validatePasswordStrength } from "@/lib/auth";
import { completeActivation } from "@/lib/services/candidates";
import { rateLimit } from "@/lib/rate-limit";
import { badRequest } from "@/lib/errors";
import { homeFor } from "@/lib/page-auth";

export const POST = publicRoute(async ({ req }) => {
  await rateLimit(`reset:${clientIp(req)}`, 20, 600);
  const { token, password } = await body(req, z.object({ token: z.string().min(10), password: z.string().max(200) }));
  const weak = validatePasswordStrength(password);
  if (weak) throw badRequest(weak);
  const user = await completeActivation(token, password);
  await createSession(user.id);
  return { redirect: homeFor(user.role) };
});
