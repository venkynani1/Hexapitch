import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { awardXp, moveCoins } from "@/lib/services/gamification";
import { redeem } from "@/lib/services/rewards";

let userId = "";
let rewardId = "";
const tag = `it${Date.now()}`;

beforeAll(async () => {
  const u = await prisma.user.create({ data: { email: `${tag}@test.local`, name: "Ledger Test", role: "CANDIDATE", status: "ACTIVE", isDemo: true, profile: { create: { tags: [] } } } });
  userId = u.id;
  rewardId = (await prisma.reward.create({ data: { name: `${tag} limited`, description: "x", category: "COLLECTIBLE", cost: 10, quantity: 1, perUserLimit: 5 } })).id;
});
afterAll(async () => {
  await prisma.user.delete({ where: { id: userId } });
  await prisma.reward.delete({ where: { id: rewardId } });
  await prisma.$disconnect();
});

describe("ledgers", () => {
  it("awards XP exactly once per idempotency key, even concurrently", async () => {
    const key = `xp:${tag}:once`;
    const results = await Promise.all(Array.from({ length: 8 }, () => awardXp({ userId, amount: 25, reason: "t", sourceType: "TEST", idempotencyKey: key }).catch(() => ({ applied: false }))));
    expect(results.filter((r) => r.applied)).toHaveLength(1);
    const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId } });
    const sum = await prisma.xpTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
    expect(p.xp).toBe(25);
    expect(sum._sum.amount).toBe(25);
  });
  it("never lets coin balances go negative under concurrent spending", async () => {
    await moveCoins({ userId, amount: 30, reason: "seed", sourceType: "TEST", idempotencyKey: `coin:${tag}:seed` });
    const spends = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => moveCoins({ userId, amount: -10, reason: "spend", sourceType: "TEST", idempotencyKey: `coin:${tag}:spend${i}` })));
    expect(spends.filter((s) => s.status === "fulfilled" && s.value.applied)).toHaveLength(3);
    const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId } });
    expect(p.coins).toBe(0);
    const ledger = await prisma.coinTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
    expect(ledger._sum.amount).toBe(0);
  });
  it("never oversells limited rewards", async () => {
    await moveCoins({ userId, amount: 100, reason: "seed2", sourceType: "TEST", idempotencyKey: `coin:${tag}:seed2` });
    const r = await Promise.allSettled([redeem(rewardId, userId), redeem(rewardId, userId), redeem(rewardId, userId)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const reward = await prisma.reward.findUniqueOrThrow({ where: { id: rewardId } });
    expect(reward.redeemedCount).toBe(1);
    const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId } });
    expect(p.coins).toBe(90);
  });
});
