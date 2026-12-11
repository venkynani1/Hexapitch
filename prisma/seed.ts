import { PrismaClient } from "@prisma/client";
import { seedDemo, wipeAll } from "../src/lib/demo/seed";

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    throw new Error("Refusing to seed demo data in production without DEMO_MODE=true");
  }
  const existing = await prisma.user.count();
  if (existing > 0) {
    if (!process.argv.includes("--reset")) {
      console.log(`Database already has ${existing} users. Use "npm run db:reset-demo" to wipe and reseed demo data.`);
      return;
    }
    const real = await prisma.user.count({ where: { isDemo: false } });
    if (real > 0 && !process.argv.includes("--force")) throw new Error(`Found ${real} non-demo users. Refusing to wipe. Pass --force if you are sure.`);
    await wipeAll(prisma);
  }
  const t = Date.now();
  const r = await seedDemo(prisma, { password: process.env.DEMO_PASSWORD || "Demo@12345", log: (s) => console.log(`  ✓ ${s}`) });
  console.log(`Seeded ${r.candidates} demo candidates in ${((Date.now() - t) / 1000).toFixed(1)}s`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
