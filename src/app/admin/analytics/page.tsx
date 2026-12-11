import Link from "next/link";
import { staffPage } from "@/lib/page-auth";
import { overview, funnel, engagementTrend, participationBy, activityPopularity, retention, learningStats, emailStats, expenditure } from "@/lib/services/analytics";
import { SEGMENTS, segmentCounts } from "@/lib/services/segments";
import { filterOptions, parseFilters } from "@/lib/filters";
import { PageTitle, Card, CardHeader, Stat, Table, Th, Td, buttonClass } from "@/components/ui";
import { TrendChart, BarsChart, Funnel } from "@/components/admin/charts";
import { FilterBar } from "@/components/admin/filters";

export const metadata = { title: "Engagement analytics" };

export default async function Analytics({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await staffPage("analytics.view");
  const sp = await searchParams;
  const f = parseFilters(sp);
  const [o, fun, trend, byBatch, byCollege, byTrack, byHouse, pop, ret, learn, mail, spend, segs, opts] = await Promise.all([
    overview(f), funnel(f), engagementTrend(f, Math.min(90, Number(sp.range ?? 30))), participationBy("batch", f), participationBy("college", f), participationBy("track", f), participationBy("house", f),
    activityPopularity(f, 15), retention(6), learningStats(), emailStats(f), expenditure(), segmentCounts(), filterOptions(),
  ]);
  const qs = new URLSearchParams(sp).toString();
  return (
    <div className="space-y-6">
      <PageTitle title="Engagement intelligence" sub="Voluntary engagement only. These figures support outreach — they never predict offers or drive onboarding decisions." action={<a href={`/api/admin/reports/engagement?${qs}`} className={buttonClass("secondary")}>Export Excel</a>} />
      <FilterBar {...opts} />
      <Card><CardHeader title="Engagement segments" sub="Click a segment to start a targeted campaign" />
        <div className="px-5 pb-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{Object.entries(SEGMENTS).map(([k, l]) => <Link key={k} href={`/admin/communications?tab=announcements&segment=${k}`} className="rounded-xl border border-line p-3 hover:border-brand-500/50"><p className="font-display text-2xl font-bold tabular-nums">{segs[k]}</p><p className="text-xs text-muted">{l}</p></Link>)}</div>
      </Card>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3"><Stat label="Activation rate" value={`${o.activationRate}%`} /><Stat label="Weekly active" value={o.wau} /><Stat label="Registration → attendance" value={`${o.participationRate}%`} /><Stat label="Email delivery" value={`${mail.deliveryRate}%`} sub={`${mail.inAppReadRate}% in-app read rate`} /></div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader title="Active candidates per day" /><div className="px-4 pb-4"><TrendChart data={trend} x="date" series={[{ key: "activeCandidates", label: "Active candidates" }]} /></div></Card>
        <Card><CardHeader title="Participation actions per day" sub="Registrations, attendance, games, quizzes, learning, community" /><div className="px-4 pb-4"><TrendChart data={trend} x="date" series={[{ key: "actions", label: "Actions" }]} /></div></Card>
        <Card><CardHeader title="Activation funnel" /><div className="px-5 pb-5"><Funnel stages={fun} /></div></Card>
        <Card><CardHeader title="Weekly retention" sub="% of each first-active cohort active again in later weeks" />
          <div className="px-5 pb-5 overflow-x-auto"><table className="text-sm w-full"><thead><tr><Th>Cohort</Th><Th>Size</Th>{ret.map((_, i) => <Th key={i}>W{i}</Th>)}</tr></thead>
            <tbody>{ret.map((r) => <tr key={r.cohort}><Td>{r.cohort}</Td><Td>{r.size}</Td>{ret.map((_, i) => { const v = r.weeks[i]; return <Td key={i} className="tabular-nums text-center" ><span className="inline-block rounded px-1.5 py-0.5" style={v != null ? { background: `color-mix(in oklab, var(--viz-1) ${Math.round(v * 0.8)}%, transparent)` } : undefined}>{v != null ? `${v}%` : ""}</span></Td>; })}</tr>)}</tbody></table></div>
        </Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {([["Batch-wise participation", byBatch], ["Track-wise participation", byTrack], ["House-wise participation", byHouse], ["College-wise participation", byCollege]] as const).map(([t, rows]) => (
          <Card key={t}><CardHeader title={t} sub="Activated vs participated" /><div className="px-4 pb-4"><BarsChart data={rows.slice(0, 10).map((r) => ({ name: r.name.length > 24 ? r.name.slice(0, 23) + "…" : r.name, activated: r.activated, participated: r.participants }))} x="name" series={[{ key: "activated", label: "Activated" }, { key: "participated", label: "Participated" }]} horizontal height={Math.max(200, rows.slice(0, 10).length * 44)} /></div></Card>
        ))}
      </div>
      <Card><CardHeader title="Activity popularity & conversion" />
        <Table className="border-0 rounded-none"><thead><tr><Th>Activity</Th><Th>Status</Th><Th className="text-right">Registered</Th><Th className="text-right">Attended</Th><Th className="text-right">Conversion</Th><Th className="text-right">Rating</Th></tr></thead>
          <tbody>{pop.map((a) => <tr key={a.id}><Td><Link className="hover:text-brand-400" href={`/admin/activities/${a.id}`}>{a.title}</Link></Td><Td className="text-muted">{a.status.toLowerCase().replace(/_/g, " ")}</Td><Td className="text-right">{a.registered}</Td><Td className="text-right">{a.attended}</Td><Td className="text-right">{a.conversion}%</Td><Td className="text-right">{a.rating ?? "—"}</Td></tr>)}</tbody></Table>
      </Card>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card><CardHeader title="Learning resources" /><ul className="px-5 pb-5 space-y-1.5 text-sm">{learn.resources.map((r) => <li key={r.title} className="flex justify-between"><span className="truncate">{r.title}</span><span className="tabular-nums">{r.completions}</span></li>)}</ul></Card>
        <Card><CardHeader title="Challenge completion" /><ul className="px-5 pb-5 space-y-1.5 text-sm">{learn.challenges.map((r) => <li key={r.title} className="flex justify-between gap-2"><span className="truncate">{r.title}</span><span className="tabular-nums shrink-0">{r.submitted}/{r.registered} · {r.completion}%</span></li>)}</ul></Card>
        <Card><CardHeader title="Event expenditure" action={<Link href="/admin/budgets" className="text-sm text-brand-400">Budgets</Link>} /><ul className="px-5 pb-5 space-y-1.5 text-sm">{spend.budgets.map((b) => <li key={b.id} className="flex justify-between"><span>{b.name}</span><span className="tabular-nums">₹{b.spent.toLocaleString("en-IN")} / {b.amount.toLocaleString("en-IN")} ({b.utilisation}%)</span></li>)}</ul></Card>
      </div>
    </div>
  );
}
