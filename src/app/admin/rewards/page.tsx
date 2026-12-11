import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { REWARD_CATEGORIES } from "@/lib/services/rewards";
import { PageTitle, Card, CardHeader, Table, Th, Td, Badge, StatusBadge, Stat } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { fmtDate } from "@/lib/utils";
import { Decide } from "./decide";

export const metadata = { title: "Rewards" };
const FIELDS: FieldDef[] = [
  { name: "name", label: "Name", type: "text", required: true }, { name: "category", label: "Category", type: "select", options: Object.entries(REWARD_CATEGORIES).map(([value, label]) => ({ value, label })) },
  { name: "description", label: "Description", type: "textarea", required: true }, { name: "image", label: "Image URL", type: "url" },
  { name: "cost", label: "HexaCoin cost", type: "number" }, { name: "quantity", label: "Quantity (empty = unlimited)", type: "number" },
  { name: "perUserLimit", label: "Per-candidate limit", type: "number" }, { name: "minLevel", label: "Minimum level", type: "number" }, { name: "expiresAt", label: "Expires", type: "datetime" },
  { name: "unitValue", label: "Budget value per unit (₹)", type: "number", hint: "For goodies & vouchers" }, { name: "requiresApproval", label: "Requires admin approval", type: "checkbox" }, { name: "active", label: "Active", type: "checkbox" },
];

export default async function Rewards({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string }> }) {
  const actor = await staffPage("rewards.manage", "rewards.approve");
  const { status = "PENDING" } = await searchParams;
  const [rewards, reds, counts, value] = await Promise.all([
    prisma.reward.findMany({ orderBy: [{ active: "desc" }, { category: "asc" }, { cost: "asc" }] }),
    prisma.redemption.findMany({ where: status === "ALL" ? {} : { status }, orderBy: { createdAt: "desc" }, take: 100, include: { reward: true, user: true } }),
    prisma.redemption.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.redemption.findMany({ where: { status: { in: ["APPROVED", "FULFILLED"] } }, include: { reward: { select: { unitValue: true } } } }),
  ]);
  const c = (s: string) => counts.find((x) => x.status === s)?._count._all ?? 0;
  return (
    <div className="space-y-6">
      <PageTitle title="Rewards Vault" sub="Inventory, approvals and fulfilment. HexaCoins have no cash value; physical rewards always require approval." action={actor.permissions.has("rewards.manage") ? <CrudModal label="New reward" title="New reward" entity="reward" fields={FIELDS} initial={{ category: "COLLECTIBLE", cost: 50, perUserLimit: 1, active: true, unitValue: 0 }} /> : undefined} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="Pending approval" value={c("PENDING")} /><Stat label="Approved, to fulfil" value={c("APPROVED")} /><Stat label="Fulfilled" value={c("FULFILLED")} /><Stat label="Physical spend" value={`₹${Math.round(value.reduce((a, r) => a + r.reward.unitValue, 0)).toLocaleString("en-IN")}`} /></div>
      <Card><CardHeader title="Redemptions" action={<div className="flex gap-1">{["PENDING", "APPROVED", "FULFILLED", "REJECTED", "ALL"].map((s) => <Link key={s} href={`/admin/rewards?status=${s}`} className={`rounded-full px-2.5 py-0.5 text-xs border ${status === s ? "border-brand-500 bg-brand-500/15" : "border-line text-muted"}`}>{s.toLowerCase()}</Link>)}</div>} />
        <Table className="border-0 rounded-none"><thead><tr><Th>Candidate</Th><Th>Reward</Th><Th>Cost</Th><Th>Status</Th><Th>Requested</Th><Th /></tr></thead>
          <tbody>{reds.map((r) => <tr key={r.id}><Td>{r.user.name}<p className="text-xs text-muted">{r.user.email}</p></Td><Td>{r.reward.name}</Td><Td>{r.cost}</Td><Td><StatusBadge status={r.status} /></Td><Td className="text-muted">{fmtDate(r.createdAt)}</Td><Td>{actor.permissions.has("rewards.approve") && <Decide id={r.id} status={r.status} />}</Td></tr>)}
            {!reds.length && <tr><Td colSpan={6} className="text-muted text-center py-6">Nothing here.</Td></tr>}</tbody></Table>
      </Card>
      <Card><CardHeader title="Inventory" />
        <Table className="border-0 rounded-none"><thead><tr><Th>Reward</Th><Th>Category</Th><Th className="text-right">Cost</Th><Th className="text-right">Stock</Th><Th>Approval</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{rewards.map((r) => <tr key={r.id}><Td className="font-medium">{r.name}</Td><Td>{REWARD_CATEGORIES[r.category as keyof typeof REWARD_CATEGORIES]}</Td><Td className="text-right">{r.cost}</Td><Td className="text-right">{r.quantity == null ? `${r.redeemedCount} / ∞` : `${r.redeemedCount} / ${r.quantity}`}</Td><Td>{r.requiresApproval ? "Required" : "Instant"}</Td><Td>{r.active ? <Badge tone="green">active</Badge> : <Badge>inactive</Badge>}</Td>
            <Td>{actor.permissions.has("rewards.manage") && <CrudModal label="Edit" title="Edit reward" size="sm" variant="ghost" entity="reward" id={r.id} fields={FIELDS} initial={{ ...r, minLevel: (r.eligibility as { minLevel?: number } | null)?.minLevel ?? "", quantity: r.quantity ?? "" }} />}</Td></tr>)}</tbody></Table>
      </Card>
    </div>
  );
}
