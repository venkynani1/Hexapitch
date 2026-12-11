import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { route } from "@/lib/api";
import { forbidden, badRequest } from "@/lib/errors";
import { seedDemo, wipeAll } from "@/lib/demo/seed";

export const maxDuration = 120;

export const POST = route(async ({ actor }) => {
  if (!env.demoMode) throw forbidden("Demo mode is off");
  if (actor.role !== "SUPER_ADMIN") throw forbidden();
  const real = await prisma.user.count({ where: { isDemo: false } });
  if (real > 0) throw badRequest(`Found ${real} non-demo accounts. Reset is disabled to protect real data.`);
  await wipeAll(prisma);
  await seedDemo(prisma, { password: env.demoPassword });
  return { ok: true };
}, { perm: ["settings.manage"] });
