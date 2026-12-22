// Runs during Vercel builds: loads the fictional demo data into an EMPTY database when DEMO_MODE=true.
// The seed script itself refuses to touch a database that already has users, so redeploys are safe.
import { execSync } from "node:child_process";
if (process.env.DEMO_MODE !== "true") {
  console.log("[maybe-seed] DEMO_MODE is not true — skipping demo data.");
} else {
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}
