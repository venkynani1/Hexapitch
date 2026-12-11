import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, CardHeader, Table, Th, Td, Stat } from "@/components/ui";
import { BarsChart } from "@/components/admin/charts";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Feedback" };

export default async function Feedback() {
  await staffPage("analytics.view");
  const fb = await prisma.feedback.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { activity: { select: { title: true, id: true } } } });
  const byAct = new Map<string, { id: string; title: string; n: number; sum: number }>();
  for (const f of fb) if (f.activity) { const r = byAct.get(f.activity.id) ?? { id: f.activity.id, title: f.activity.title, n: 0, sum: 0 }; r.n++; r.sum += f.rating; byAct.set(f.activity.id, r); }
  const dist = [1, 2, 3, 4, 5].map((s) => ({ stars: `${s} ★`, responses: fb.filter((f) => f.rating === s).length }));
  const avg = fb.length ? Math.round((fb.reduce((a, f) => a + f.rating, 0) / fb.length) * 10) / 10 : 0;
  return (
    <div className="space-y-6">
      <PageTitle title="Feedback" sub="Anonymous to other candidates; visible to admins for improving activities." />
      <div className="grid grid-cols-3 gap-3"><Stat label="Responses" value={fb.length} /><Stat label="Average rating" value={`${avg} / 5`} /><Stat label="With comments" value={fb.filter((f) => f.comment).length} /></div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader title="Rating distribution" /><div className="px-4 pb-4"><BarsChart data={dist} x="stars" xLabel="Rating" series={[{ key: "responses", label: "Responses" }]} height={220} /></div></Card>
        <Card><CardHeader title="By activity" /><Table className="border-0 rounded-none"><thead><tr><Th>Activity</Th><Th className="text-right">Responses</Th><Th className="text-right">Average</Th></tr></thead><tbody>{[...byAct.values()].sort((a, b) => b.n - a.n).map((r) => <tr key={r.id}><Td><Link href={`/admin/activities/${r.id}`} className="hover:text-brand-400">{r.title}</Link></Td><Td className="text-right">{r.n}</Td><Td className="text-right">{(r.sum / r.n).toFixed(1)}</Td></tr>)}</tbody></Table></Card>
      </div>
      <Card><CardHeader title="Comments" /><ul className="divide-y divide-line">{fb.filter((f) => f.comment).slice(0, 60).map((f) => <li key={f.id} className="px-5 py-3 text-sm"><span className="text-amber-400">{"★".repeat(f.rating)}</span> <span>{f.comment}</span><p className="text-xs text-muted">{f.activity?.title} · {fmtDate(f.createdAt)}</p></li>)}</ul></Card>
    </div>
  );
}
