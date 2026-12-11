import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { xlsxResponse } from "@/lib/xlsx";

export const GET = route(async () => {
  const [xp, coins] = await Promise.all([prisma.xpTransaction.findMany({ orderBy: { createdAt: "desc" }, take: 50000, include: { user: { select: { email: true } } } }), prisma.coinTransaction.findMany({ orderBy: { createdAt: "desc" }, take: 50000, include: { user: { select: { email: true } } } })]);
  return xlsxResponse("ledger", [
    { name: "XP", columns: ["When", "Candidate", "Amount", "Reason", "Source", "Idempotency key", "By admin"], rows: xp.map((t) => [t.createdAt, t.user.email, t.amount, t.reason, t.sourceType, t.idempotencyKey, t.createdById]) },
    { name: "HexaCoins", columns: ["When", "Candidate", "Amount", "Balance after", "Reason", "Source", "Idempotency key"], rows: coins.map((t) => [t.createdAt, t.user.email, t.amount, t.balanceAfter, t.reason, t.sourceType, t.idempotencyKey]) },
  ]);
}, { perm: ["analytics.view"] });
