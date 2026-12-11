import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { publicRoute, body } from "@/lib/api";
import { createSession } from "@/lib/auth";
import { forbidden, notFound } from "@/lib/errors";
import { homeFor } from "@/lib/page-auth";

const DEMO_EMAILS: Record<string, string> = {
  CANDIDATE: "demo.candidate@hexaverse.demo",
  SUPER_ADMIN: "superadmin@hexaverse.demo",
  ENGAGEMENT_ADMIN: "engagement@hexaverse.demo",
  EVENT_HOST: "host@hexaverse.demo",
  EVALUATOR: "evaluator@hexaverse.demo",
};

export const POST = publicRoute(async ({ req }) => {
  if (!env.demoMode) throw forbidden("Demo sign-in is disabled");
  const { role } = await body(req, z.object({ role: z.enum(["CANDIDATE", "SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"]) }));
  const user = await prisma.user.findUnique({ where: { email: DEMO_EMAILS[role] } });
  if (!user || !user.isDemo) throw notFound("Demo data isn't loaded. Run npm run db:seed.");
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  return { redirect: homeFor(user.role) };
});
