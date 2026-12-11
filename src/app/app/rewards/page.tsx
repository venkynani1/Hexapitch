import { Coins, Gift } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { REWARD_CATEGORIES } from "@/lib/services/rewards";
import { getConfig, levelFor } from "@/lib/config";
import { PageTitle, Card, CardHeader, Badge, StatusBadge, Table, Th, Td } from "@/components/ui";
import { fmtDate, cn } from "@/lib/utils";
import { RedeemButton, CancelRedemption } from "./buttons";

export const metadata = { title: "Rewards Vault" };

export default async function Rewards() {
  const actor = await candidatePage();
  const [p, rewards, mine, ledger, levels] = await Promise.all([
    prisma.candidateProfile.findUniqueOrThrow({ where: { userId: actor.id } }),
    prisma.reward.findMany({ where: { active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: [{ category: "asc" }, { cost: "asc" }] }),
    prisma.redemption.findMany({ where: { userId: actor.id }, include: { reward: true }, orderBy: { createdAt: "desc" } }),
    prisma.coinTransaction.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    getConfig("levels"),
  ]);
  const myLevel = levelFor(p.xp, levels).index;
  const counts = new Map<string, number>();
  for (const r of mine) if (!["REJECTED", "CANCELLED"].includes(r.status)) counts.set(r.rewardId, (counts.get(r.rewardId) ?? 0) + 1);
  return (
    <div className="space-y-8">
      <PageTitle title="Rewards Vault" sub="Spend HexaCoins on cosmetics, collectibles and approved goodies. HexaCoins have no cash value and can't be transferred." action={<div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2"><Coins className="h-5 w-5 text-amber-300" /><span className="font-display text-2xl font-bold tabular-nums">{p.coins}</span></div>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rewards.map((r) => {
          const el = (r.eligibility ?? {}) as { minLevel?: number };
          const left = r.quantity == null ? null : r.quantity - r.redeemedCount;
          const reached = (counts.get(r.id) ?? 0) >= r.perUserLimit;
          const locked = el.minLevel && myLevel < el.minLevel;
          return (
            <Card key={r.id} className="flex flex-col overflow-hidden">
              <div className={cn("grid h-28 place-items-center bg-gradient-to-br", r.category === "GOODIE" || r.category === "VOUCHER" ? "from-amber-500/30 to-rose-500/20" : "from-brand-500/30 to-cyan-500/20")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.image ? <img src={r.image} alt="" className="h-full w-full object-cover" /> : <Gift className="h-10 w-10 text-fg/70" />}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center gap-2"><Badge>{REWARD_CATEGORIES[r.category as keyof typeof REWARD_CATEGORIES] ?? r.category}</Badge>{r.requiresApproval && <Badge tone="amber">Needs approval</Badge>}</div>
                <p className="mt-2 font-display font-semibold">{r.name}</p>
                <p className="text-sm text-muted mt-0.5">{r.description}</p>
                <p className="mt-2 text-xs text-muted">{left == null ? "Unlimited" : left > 0 ? `${left} left` : "Out of stock"}{r.expiresAt ? ` · until ${fmtDate(r.expiresAt, false)}` : ""}{el.minLevel ? ` · level ${el.minLevel}+` : ""}</p>
                <div className="mt-auto pt-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-display text-lg font-bold"><Coins className="h-4 w-4 text-amber-300" />{r.cost}</span>
                  <RedeemButton id={r.id} name={r.name} cost={r.cost} disabled={reached || !!locked || (left != null && left <= 0) || p.coins < r.cost} label={reached ? "Owned" : locked ? "Locked" : p.coins < r.cost ? "Not enough coins" : "Redeem"} />
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="My redemptions" />
          <Table className="border-0 rounded-none"><thead><tr><Th>Reward</Th><Th>Status</Th><Th>Date</Th><Th /></tr></thead>
            <tbody>{mine.length ? mine.map((r) => <tr key={r.id}><Td>{r.reward.name}</Td><Td><StatusBadge status={r.status} /></Td><Td className="text-muted whitespace-nowrap">{fmtDate(r.createdAt, false)}</Td><Td>{r.status === "PENDING" && <CancelRedemption id={r.id} />}</Td></tr>) : <tr><Td colSpan={4} className="text-muted">No redemptions yet.</Td></tr>}</tbody>
          </Table>
        </Card>
        <Card><CardHeader title="Coin history" />
          <Table className="border-0 rounded-none"><thead><tr><Th>What</Th><Th className="text-right">Coins</Th><Th className="text-right">Balance</Th></tr></thead>
            <tbody>{ledger.map((l) => <tr key={l.id}><Td><p>{l.reason}</p><p className="text-xs text-muted">{fmtDate(l.createdAt)}</p></Td><Td className={cn("text-right tabular-nums font-semibold", l.amount > 0 ? "text-emerald-400" : "text-rose-400")}>{l.amount > 0 ? "+" : ""}{l.amount}</Td><Td className="text-right tabular-nums text-muted">{l.balanceAfter}</Td></tr>)}</tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
