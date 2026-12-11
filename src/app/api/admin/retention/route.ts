import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { getConfig } from "@/lib/config";
import { daysAgo } from "@/lib/utils";
import { audit } from "@/lib/audit";

export const POST = route(async ({ actor }) => {
  const { retentionDays } = await getConfig("privacy");
  const cutoff = daysAgo(retentionDays);
  const [ev, em, rl] = await Promise.all([
    prisma.engagementEvent.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.emailLog.updateMany({ where: { createdAt: { lt: cutoff } }, data: { body: "[purged]" } }),
    prisma.rateLimit.deleteMany({ where: { windowStart: { lt: daysAgo(1) } } }),
  ]);
  await audit(actor.id, "retention.apply", "PlatformConfig", "privacy", { events: ev.count, emails: em.count, rateLimits: rl.count });
  return { events: ev.count, emails: em.count };
}, { perm: ["settings.manage"] });
