import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Seasons" };

export default async function Seasons() {
  await staffPage("seasons.manage");
  const [seasons, acts] = await Promise.all([prisma.season.findMany({ orderBy: { startAt: "desc" }, include: { _count: { select: { progress: true, missions: true } } } }), prisma.activity.findMany({ where: { isTemplate: false }, select: { id: true, title: true }, take: 100, orderBy: { createdAt: "desc" } })]);
  const FIELDS: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true }, { name: "theme", label: "Theme", type: "text" },
    { name: "storyline", label: "Storyline", type: "textarea" }, { name: "startAt", label: "Starts", type: "datetime" }, { name: "endAt", label: "Ends", type: "datetime" },
    { name: "finaleActivityId", label: "Grand finale activity", type: "select", options: [{ value: "", label: "None" }, ...acts.map((a) => ({ value: a.id, label: a.title }))] },
    { name: "tiers", label: "Progression tiers", type: "rows", columns: [{ name: "tier", label: "Tier #", type: "number" }, { name: "points", label: "Points needed", type: "number" }, { name: "reward", label: "Reward", type: "text" }], hint: "Season points = XP earned during the season" },
    { name: "active", label: "Active", type: "checkbox" },
  ];
  const now = new Date();
  return (
    <div>
      <PageTitle title="Seasons" sub="Optional battle-pass style progression — no purchases, only participation. Lifetime achievements are kept when a season ends." action={<CrudModal label="New season" title="New season" entity="season" fields={FIELDS} initial={{ active: true, tiers: [{ tier: 1, points: 50, reward: "Season badge" }] }} />} />
      <div className="grid gap-4 md:grid-cols-2">
        {seasons.map((s) => { const state = s.startAt > now ? "Upcoming" : s.endAt < now ? "Ended" : "Running"; return (
          <Card key={s.id} className="p-5">
            <div className="flex items-start justify-between"><div><p className="font-display text-xl font-bold">{s.name}</p><p className="text-sm text-muted">{fmtDate(s.startAt, false)} – {fmtDate(s.endAt, false)}</p></div><Badge tone={state === "Running" ? "green" : state === "Upcoming" ? "cyan" : "default"}>{state}</Badge></div>
            {s.storyline && <p className="mt-2 text-sm text-muted line-clamp-3">{s.storyline}</p>}
            <p className="mt-3 text-sm">{(s.tiers as unknown[]).length} tiers · {s._count.progress} participants · {s._count.missions} missions</p>
            <div className="mt-3"><CrudModal label="Edit" title={`Edit ${s.name}`} size="sm" variant="secondary" entity="season" id={s.id} fields={FIELDS} initial={{ ...s, finaleActivityId: s.finaleActivityId ?? "" }} /></div>
          </Card>
        ); })}
      </div>
    </div>
  );
}
