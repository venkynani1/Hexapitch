import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { staffPage, homeFor } from "@/lib/page-auth";
import { overview, funnel, engagementTrend, activityPopularity } from "@/lib/services/analytics";
import { filterOptions, parseFilters } from "@/lib/filters";
import { prisma } from "@/lib/db";
import { PageTitle, Stat, Card, CardHeader, StatusBadge, buttonClass } from "@/components/ui";
import { TrendChart, BarsChart, Funnel } from "@/components/admin/charts";
import { FilterBar } from "@/components/admin/filters";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Admin overview" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const actor = await staffPage();
  const sp = await searchParams;
  if (!actor.permissions.has("analytics.view")) redirect(homeFor(actor.role));
  const f = parseFilters(sp);
  const [o, fun, trend, pop, opts, upcoming, pending, reports, failed] = await Promise.all([
    overview(f), funnel(f), engagementTrend(f, Math.min(90, Number(sp.range ?? 30))), activityPopularity(f, 8), filterOptions(),
    prisma.activity.findMany({ where: { isTemplate: false, startAt: { gte: new Date() }, status: { in: ["SCHEDULED", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE"] } }, orderBy: { startAt: "asc" }, take: 6, include: { _count: { select: { registrations: { where: { status: "REGISTERED" } } } } } }),
    prisma.redemption.count({ where: { status: "PENDING" } }),
    prisma.moderationReport.count({ where: { status: "OPEN" } }),
    prisma.emailLog.count({ where: { status: "FAILED" } }),
  ]);
  return (
    <div>
      <PageTitle title="Command Centre" sub="Live, calculated metrics for Segue pre-onboarding engagement." action={<Link href="/admin/activities/new" className={buttonClass("primary")}>New activity</Link>} />
      {sp.denied && <p className="mb-4 rounded-xl bg-amber-500/15 px-4 py-2 text-sm text-amber-600 dark:text-amber-300">You don't have permission for that page.</p>}
      <FilterBar {...opts} />
      {(pending > 0 || reports > 0 || failed > 0) && (
        <div className="mb-5 flex flex-wrap gap-2">
          {pending > 0 && <Link href="/admin/rewards?tab=redemptions" className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm"><AlertTriangle className="h-4 w-4 text-amber-500" />{pending} redemptions to approve</Link>}
          {reports > 0 && <Link href="/admin/moderation" className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-sm"><AlertTriangle className="h-4 w-4 text-amber-500" />{reports} open reports</Link>}
          {failed > 0 && <Link href="/admin/communications?tab=outbox&status=FAILED" className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-sm"><AlertTriangle className="h-4 w-4 text-rose-500" />{failed} failed emails</Link>}
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
        <Stat label="Invited candidates" value={o.invited.toLocaleString()} />
        <Stat label="Activated" value={o.activated.toLocaleString()} sub={`${o.activationRate}% activation`} />
        <Stat label="Awaiting onboarding" value={o.awaiting.toLocaleString()} />
        <Stat label="Daily active" value={o.dau} sub={`${o.wau} weekly · ${o.mau} monthly`} />
        <Stat label="Event participation" value={`${o.participationRate}%`} sub={`${o.attended}/${o.registrations} registrations`} />
        <Stat label="Learning participation" value={`${o.learningParticipation}%`} sub={`${o.learners} learners`} />
        <Stat label="Upcoming activities" value={o.upcoming} />
        <Stat label="Live now" value={o.live} />
        <Stat label="Completed (period)" value={o.completed} />
        <Stat label="XP awarded" value={o.xpAwarded.toLocaleString()} />
        <Stat label="Rewards redeemed" value={o.rewardsRedeemed} sub={`${o.coinsAwarded.toLocaleString()} coins earned`} />
        <Stat label="Feedback rating" value={o.feedbackAvg ? `${o.feedbackAvg} / 5` : "—"} sub={`${o.feedbackCount} responses`} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader title="Active candidates per day" sub="Distinct candidates with any activity" /><div className="px-4 pb-4"><TrendChart data={trend} x="date" series={[{ key: "activeCandidates", label: "Active candidates" }]} /></div></Card>
        <Card><CardHeader title="Activation funnel" /><div className="px-5 pb-5"><Funnel stages={fun} /></div></Card>
        <Card className="xl:col-span-2"><CardHeader title="Most popular activities" sub="Registered vs attended" /><div className="px-4 pb-4"><BarsChart data={pop.map((p) => ({ name: p.title.length > 22 ? p.title.slice(0, 21) + "…" : p.title, registered: p.registered, attended: p.attended }))} x="name" xLabel="Activity" series={[{ key: "registered", label: "Registered" }, { key: "attended", label: "Attended" }]} horizontal height={300} /></div></Card>
        <Card><CardHeader title="Coming up" action={<Link href="/admin/calendar" className="text-sm text-brand-400">Calendar</Link>} />
          <ul className="px-5 pb-5 space-y-3">{upcoming.map((a) => <li key={a.id}><Link href={`/admin/activities/${a.id}`} className="block hover:text-brand-400"><p className="text-sm font-medium truncate">{a.title}</p><p className="text-xs text-muted flex items-center gap-2">{fmtDate(a.startAt)} · {a._count.registrations} registered <StatusBadge status={a.status} /></p></Link></li>)}{!upcoming.length && <li className="text-sm text-muted">Nothing scheduled.</li>}</ul>
        </Card>
      </div>
    </div>
  );
}
