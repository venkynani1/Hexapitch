import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { expenditure } from "@/lib/services/analytics";
import { PageTitle, Card, CardHeader, Progress, Table, Th, Td } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Budgets" };

export default async function Budgets() {
  await staffPage("budgets.manage");
  const [budgets, ex, acts] = await Promise.all([prisma.budget.findMany({ include: { expenses: { include: { activity: { select: { title: true } } }, orderBy: { spentAt: "desc" } } } }), expenditure(), prisma.activity.findMany({ where: { isTemplate: false }, select: { id: true, title: true }, take: 100, orderBy: { createdAt: "desc" } })]);
  const BF: FieldDef[] = [{ name: "name", label: "Name", type: "text", required: true }, { name: "category", label: "Category", type: "select", options: ["EVENTS", "REWARDS", "GOODIES", "PLATFORM", "OTHER"].map((c) => ({ value: c, label: c.toLowerCase() })) }, { name: "amount", label: "Amount (₹)", type: "number" }, { name: "startDate", label: "From", type: "date" }, { name: "endDate", label: "To", type: "date" }];
  const EF = (budgetId: string): FieldDef[] => [{ name: "description", label: "Description", type: "text", required: true }, { name: "amount", label: "Amount (₹)", type: "number" }, { name: "activityId", label: "Activity", type: "select", options: [{ value: "", label: "None" }, ...acts.map((a) => ({ value: a.id, label: a.title }))] }, { name: "spentAt", label: "Date", type: "date" }];
  return (
    <div className="space-y-6">
      <PageTitle title="Budgets" sub="Track event spend and approved physical rewards. Rewards/goodies budgets include the value of approved redemptions automatically." action={<CrudModal label="New budget" title="New budget" entity="budget" fields={BF} initial={{ category: "EVENTS" }} />} />
      {budgets.map((b) => { const s = ex.budgets.find((x) => x.id === b.id)!; return (
        <Card key={b.id}><CardHeader title={b.name} sub={`${b.category.toLowerCase()} · ₹${s.spent.toLocaleString("en-IN")} of ₹${b.amount.toLocaleString("en-IN")} used`} action={<div className="flex gap-1"><CrudModal label="Add expense" title="Add expense" size="sm" variant="secondary" entity="expense" fields={EF(b.id)} extra={{ budgetId: b.id }} /><CrudModal label="Edit" title="Edit budget" size="sm" variant="ghost" entity="budget" id={b.id} fields={BF} initial={b} /></div>} />
          <div className="px-5"><Progress value={s.utilisation / 100} barClass={s.utilisation > 90 ? "from-rose-500 to-amber-500" : undefined} /></div>
          <Table className="border-0 rounded-none mt-3"><thead><tr><Th>Date</Th><Th>Description</Th><Th>Activity</Th><Th className="text-right">Amount</Th><Th /></tr></thead>
            <tbody>{b.expenses.map((e) => <tr key={e.id}><Td className="text-muted">{fmtDate(e.spentAt, false)}</Td><Td>{e.description}</Td><Td className="text-muted">{e.activity?.title ?? "—"}</Td><Td className="text-right tabular-nums">₹{e.amount.toLocaleString("en-IN")}</Td><Td><ActionButton method="DELETE" url={`/api/admin/crud/expense/${e.id}`} size="sm" variant="ghost" confirm="Delete expense?">Delete</ActionButton></Td></tr>)}
              {(b.category === "REWARDS" || b.category === "GOODIES") && <tr><Td /><Td className="text-muted">Approved reward redemptions (automatic)</Td><Td /><Td className="text-right tabular-nums">₹{ex.rewardValue.toLocaleString("en-IN")}</Td><Td /></tr>}</tbody></Table>
        </Card>
      ); })}
    </div>
  );
}
