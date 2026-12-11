/**
 * Creates (or re-invites) a Super Admin and prints a one-time activation link.
 * Usage: npm run admin:create -- you@company.com "Your Name"
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "crypto";

const prisma = new PrismaClient();
const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ").trim();

async function main() {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
    console.error('Usage: npm run admin:create -- you@company.com "Your Name"');
    process.exit(1);
  }
  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing && existing.role !== "SUPER_ADMIN") throw new Error("That email belongs to a non-admin account");
  const user = existing ?? (await prisma.user.create({ data: { email: email.toLowerCase(), name, role: "SUPER_ADMIN", status: "INVITED" } }));
  await prisma.invitation.updateMany({ where: { userId: user.id, usedAt: null }, data: { revokedAt: new Date() } });
  const token = randomBytes(32).toString("base64url");
  await prisma.invitation.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 24 * 3600_000) } });
  await prisma.auditLog.create({ data: { action: "admin.bootstrap", entityType: "User", entityId: user.id, subjectId: user.id } });
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  console.log(`\nSuper Admin ready: ${user.email}\nActivation link (valid 24 hours, single use):\n\n  ${base}/activate?token=${token}\n`);
}

main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
