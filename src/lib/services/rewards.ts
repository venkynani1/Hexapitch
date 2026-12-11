import { prisma } from "../db";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { getConfig, levelFor } from "../config";
import { moveCoins } from "./gamification";
import { notify } from "./notify";
import { logEngagement } from "../engagement";

export const REWARD_CATEGORIES = { AVATAR: "Avatar accessory", THEME: "Profile theme", COLLECTIBLE: "Digital collectible", BADGE: "Special badge", PRIVILEGE: "Event privilege", GOODIE: "Approved goodie", VOUCHER: "Approved voucher" } as const;
const DIGITAL = ["AVATAR", "THEME", "COLLECTIBLE", "BADGE"];

export async function redeem(rewardId: string, userId: string) {
  const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
  if (!reward || !reward.active) throw notFound("Reward not available");
  if (reward.expiresAt && reward.expiresAt < new Date()) throw badRequest("This reward has expired");
  const profile = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId } });
  const el = (reward.eligibility ?? {}) as { minLevel?: number; batchIds?: string[]; houseIds?: string[] };
  if (el.minLevel && levelFor(profile.xp, await getConfig("levels")).index < el.minLevel) throw forbidden(`Reach level ${el.minLevel} to unlock this reward`);
  if (el.batchIds?.length && !el.batchIds.includes(profile.batchId ?? "")) throw forbidden("Not available for your batch");
  if (el.houseIds?.length && !el.houseIds.includes(profile.houseId ?? "")) throw forbidden("Not available for your house");
  const mine = await prisma.redemption.count({ where: { rewardId, userId, status: { notIn: ["REJECTED", "CANCELLED"] } } });
  if (mine >= reward.perUserLimit) throw conflict("You've reached the limit for this reward");

  const redemption = await prisma.$transaction(async (tx) => {
    if (reward.quantity != null) {
      const ok = await tx.reward.updateMany({ where: { id: rewardId, redeemedCount: { lt: reward.quantity } }, data: { redeemedCount: { increment: 1 } } });
      if (!ok.count) throw conflict("Out of stock");
    } else await tx.reward.update({ where: { id: rewardId }, data: { redeemedCount: { increment: 1 } } });
    const auto = !reward.requiresApproval && DIGITAL.includes(reward.category);
    const r = await tx.redemption.create({ data: { rewardId, userId, cost: reward.cost, status: reward.requiresApproval ? "PENDING" : auto ? "FULFILLED" : "APPROVED", fulfilledAt: auto ? new Date() : null } });
    await moveCoins({ userId, amount: -reward.cost, reason: `Redeemed ${reward.name}`, sourceType: "REDEMPTION", sourceId: r.id, idempotencyKey: `redeem:${r.id}` }, tx);
    if (auto) await tx.candidateProfile.update({ where: { userId }, data: { ownedItems: { push: reward.id } } });
    return r;
  });
  await logEngagement(userId, "REDEEM", redemption.id);
  await notify(userId, { kind: "REWARD", title: redemption.status === "PENDING" ? `Redemption requested: ${reward.name}` : `You got ${reward.name}!`, link: "/app/rewards" });
  return redemption;
}

async function refund(redemptionId: string, reason: string) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.redemption.findUniqueOrThrow({ where: { id: redemptionId } });
    await moveCoins({ userId: r.userId, amount: r.cost, reason, sourceType: "REFUND", sourceId: r.id, idempotencyKey: `refund:${r.id}` }, tx);
    await tx.reward.update({ where: { id: r.rewardId }, data: { redeemedCount: { decrement: 1 } } });
  });
}

export async function cancelRedemption(id: string, userId: string) {
  const r = await prisma.redemption.findUnique({ where: { id }, include: { reward: true } });
  if (!r || r.userId !== userId) throw notFound();
  if (r.status !== "PENDING") throw badRequest("Only pending requests can be cancelled");
  await prisma.redemption.update({ where: { id }, data: { status: "CANCELLED" } });
  await refund(id, `Cancelled ${r.reward.name}`);
}

export async function decideRedemption(id: string, decision: "APPROVE" | "REJECT" | "FULFIL", actor: Actor, note?: string) {
  const r = await prisma.redemption.findUnique({ where: { id }, include: { reward: true } });
  if (!r) throw notFound();
  if (decision === "REJECT") {
    if (!["PENDING", "APPROVED"].includes(r.status)) throw badRequest("Cannot reject now");
    await prisma.redemption.update({ where: { id }, data: { status: "REJECTED", decidedById: actor.id, decidedAt: new Date(), note } });
    await refund(id, `Refund: ${r.reward.name} not approved`);
    await notify(r.userId, { kind: "REWARD", title: `Your request for ${r.reward.name} was not approved`, body: note ? `${note} — coins refunded.` : "Your HexaCoins were refunded.", link: "/app/rewards" });
  } else if (decision === "APPROVE") {
    if (r.status !== "PENDING") throw badRequest("Only pending requests can be approved");
    await prisma.redemption.update({ where: { id }, data: { status: "APPROVED", decidedById: actor.id, decidedAt: new Date(), note } });
    if (DIGITAL.includes(r.reward.category)) await prisma.candidateProfile.update({ where: { userId: r.userId }, data: { ownedItems: { push: r.rewardId } } });
    await notify(r.userId, { kind: "REWARD", title: `Approved: ${r.reward.name}`, link: "/app/rewards" });
  } else {
    if (!["APPROVED", "PENDING"].includes(r.status)) throw badRequest("Approve before fulfilling");
    await prisma.redemption.update({ where: { id }, data: { status: "FULFILLED", fulfilledAt: new Date(), decidedById: r.decidedById ?? actor.id, decidedAt: r.decidedAt ?? new Date(), note: note ?? r.note } });
    await notify(r.userId, { kind: "REWARD", title: `${r.reward.name} is on its way!`, link: "/app/rewards" });
  }
  await audit(actor.id, `redemption.${decision.toLowerCase()}`, "Redemption", id, { note }, r.userId);
}
