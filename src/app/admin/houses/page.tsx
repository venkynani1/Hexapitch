import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { leaderboard } from "@/lib/services/gamification";
import { PageTitle, Card, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";

export const metadata = { title: "Houses" };
const FIELDS: FieldDef[] = [
  { name: "name", label: "Name", type: "text", required: true }, { name: "color", label: "Colour", type: "color" }, { name: "accent", label: "Accent colour (hex)", type: "text" },
  { name: "motto", label: "Motto", type: "text", full: true }, { name: "logo", label: "Logo URL", type: "url" }, { name: "banner", label: "Banner URL", type: "url" }, { name: "active", label: "Active", type: "checkbox" },
];

export default async function Houses() {
  await staffPage("houses.manage");
  const [houses, board] = await Promise.all([prisma.house.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { members: true } } } }), leaderboard("house")]);
  return (
    <div>
      <PageTitle title="Houses" sub="Permanent communities. Scores are averaged per member so size doesn't decide the winner (configurable in Platform settings)." action={<><ActionButton url="/api/admin/houses/rebalance" variant="secondary" confirm="Assign every candidate without a house to the smallest active house?" success="Unassigned candidates placed">Place unassigned candidates</ActionButton><CrudModal label="New house" title="New house" entity="house" fields={FIELDS} initial={{ color: "#7c3aed", active: true }} /></>} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {houses.map((h) => { const b = (board as { id: string; rank: number; average: number; total: number }[]).find((x) => x.id === h.id); return (
          <Card key={h.id} className="overflow-hidden">
            <div className="h-20 grid place-items-center" style={{ background: `linear-gradient(135deg, ${h.color}, ${h.color}66)` }}><span className="hex grid h-12 w-12 place-items-center bg-white/20 font-display text-2xl font-bold text-white">{h.name[0]}</span></div>
            <div className="p-4"><div className="flex items-center justify-between"><p className="font-display text-lg font-semibold">{h.name}</p>{!h.active && <Badge>disabled</Badge>}</div><p className="text-sm text-muted">{h.motto}</p>
              <p className="mt-3 text-sm">{h._count.members} members{b && <> · rank #{b.rank} · {b.average} avg XP</>}</p>
              <div className="mt-3"><CrudModal label="Edit" title={`Edit ${h.name}`} size="sm" variant="secondary" entity="house" id={h.id} fields={FIELDS} initial={h} /></div></div>
          </Card>
        ); })}
      </div>
    </div>
  );
}
