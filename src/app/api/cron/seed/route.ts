import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { seedDemo, wipeAll } from "@/lib/demo/seed";

export const maxDuration = 300;

/**
 * Loads (or reloads) the fictional demo dataset. Demo mode only; needs CRON_SECRET.
 * Runs inside a function next to the database, which is far faster than seeding from the build machine.
 * Refuses if any non-demo account exists, so it can never wipe real data.
 */
export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.cronSecret || !safeEqual(auth, `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!env.demoMode) return NextResponse.json({ error: "Demo mode is off" }, { status: 403 });
  const real = await prisma.user.count({ where: { isDemo: false } });
  if (real > 0) return NextResponse.json({ error: `Found ${real} non-demo accounts; refusing to reset.` }, { status: 400 });
  const started = Date.now();
  await wipeAll(prisma);
  const result = await seedDemo(prisma, { password: env.demoPassword });
  return NextResponse.json({ ok: true, ms: Date.now() - started, result });
}
