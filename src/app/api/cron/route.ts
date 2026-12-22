import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { runActivityAutomation } from "@/lib/services/activities";
import { runScheduledAnnouncements } from "@/lib/services/announcements";

/** Background jobs: scheduled announcements, registration windows and reminders. Called by Vercel Cron (daily on Hobby plans); site traffic also triggers it every 5 minutes via maybeRunAutomation. */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.cronSecret || !safeEqual(auth, `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [activities, announcements] = await Promise.all([runActivityAutomation(), runScheduledAnnouncements()]);
  return NextResponse.json({ ok: true, activities, announcements, at: new Date().toISOString() });
}
