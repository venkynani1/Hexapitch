import { prisma } from "../db";
import { runActivityAutomation } from "./activities";
import { runScheduledAnnouncements } from "./announcements";

const KEY = "automation_tick";
const EVERY_MS = 5 * 60_000;

/**
 * Runs scheduled work (registration windows, reminders, scheduled announcements) at most once
 * every 5 minutes, triggered by normal site traffic. Complements the daily Vercel cron on Hobby plans.
 * The atomic claim means only one request runs it, even under concurrency.
 */
export async function maybeRunAutomation() {
  const cutoff = new Date(Date.now() - EVERY_MS);
  const claimed = await prisma.$executeRaw`
    INSERT INTO "PlatformConfig" ("key", "value", "updatedAt") VALUES (${KEY}, '{}'::jsonb, now())
    ON CONFLICT ("key") DO UPDATE SET "updatedAt" = now() WHERE "PlatformConfig"."updatedAt" < ${cutoff}`;
  if (!claimed) return null;
  const [activities, announcements] = await Promise.all([runActivityAutomation(), runScheduledAnnouncements()]);
  return { activities, announcements };
}
