import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, CardHeader, StatusBadge, Empty, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { relTime } from "@/lib/utils";
import { ModActions, PostAsTeam } from "./client";

export const metadata = { title: "Community moderation" };

export default async function Moderation({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await staffPage("community.moderate");
  const { status = "OPEN" } = await searchParams;
  const reports = await prisma.moderationReport.findMany({ where: { status }, orderBy: { createdAt: "desc" }, take: 100, include: { reporter: true } });
  const threadIds = reports.filter((r) => r.targetType === "THREAD").map((r) => r.targetId);
  const postIds = reports.filter((r) => r.targetType === "POST").map((r) => r.targetId);
  const [threads, posts, recent, restricted, comms] = await Promise.all([
    prisma.thread.findMany({ where: { id: { in: threadIds } }, include: { author: true } }), prisma.post.findMany({ where: { id: { in: postIds } }, include: { author: true } }),
    prisma.thread.findMany({ orderBy: { createdAt: "desc" }, take: 15, include: { author: true, community: true } }),
    prisma.candidateProfile.findMany({ where: { communityRestrictedUntil: { gt: new Date() } }, include: { user: true } }),
    prisma.community.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }], include: { _count: { select: { threads: true } } } }),
  ]);
  const content = (r: (typeof reports)[number]) => r.targetType === "THREAD" ? threads.find((t) => t.id === r.targetId) : posts.find((p) => p.id === r.targetId);
  const CF: FieldDef[] = [{ name: "name", label: "Name", type: "text", required: true }, { name: "kind", label: "Kind", type: "select", options: ["INTEREST", "GENERAL", "EVENT", "TEAM"].map((k) => ({ value: k, label: k.toLowerCase() })) }, { name: "refId", label: "Activity or team ID (event/team spaces)", type: "text" }, { name: "description", label: "Description", type: "textarea" }, { name: "archived", label: "Archived", type: "checkbox" }];
  return (
    <div className="space-y-6">
      <PageTitle title="Community moderation" sub="Reports, removals and restrictions. Every action is audit-logged." action={<><PostAsTeam communities={comms.map((c) => ({ id: c.id, name: c.name }))} /><CrudModal label="New space" title="New community space" variant="secondary" entity="community" fields={CF} initial={{ kind: "INTEREST" }} /></>} />
      <div className="flex gap-2">{["OPEN", "ACTIONED", "DISMISSED"].map((s) => <Link key={s} href={`/admin/moderation?status=${s}`} className={`rounded-full border px-3 py-1 text-sm ${status === s ? "border-brand-500 bg-brand-500/15" : "border-line text-muted"}`}>{s.toLowerCase()}</Link>)}</div>
      <Card><CardHeader title="Reports" />
        {reports.length ? <ul className="divide-y divide-line">{reports.map((r) => { const c = content(r); return (
          <li key={r.id} className="px-5 py-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm"><Badge>{r.targetType.toLowerCase()}</Badge><span className="text-muted">reported by {r.reporter.name} {relTime(r.createdAt)}</span><StatusBadge status={r.status} /></div>
            <p className="text-sm"><span className="text-muted">Reason:</span> {r.reason}</p>
            {c && <blockquote className="rounded-lg bg-surface2 px-3 py-2 text-sm"><span className="text-muted">{c.author.name}:</span> {"title" in c ? <strong>{c.title} — </strong> : null}{c.body}{c.removedAt && <Badge tone="red" className="ml-2">removed</Badge>}</blockquote>}
            {r.status === "OPEN" && <ModActions reportId={r.id} targetType={r.targetType} />}
            {r.resolution && <p className="text-xs text-muted">Resolution: {r.resolution}</p>}
          </li>
        ); })}</ul> : <Empty title="No reports here" />}
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Recent threads" /><ul className="px-5 pb-5 space-y-2 text-sm">{recent.map((t) => <li key={t.id} className="flex justify-between gap-2"><span className="truncate">{t.pinned && "📌 "}{t.title} <span className="text-muted">· {t.community.name} · {t.author.name}</span>{t.removedAt && <Badge tone="red" className="ml-1">removed</Badge>}</span><ModActions targetType="THREAD" targetId={t.id} compact removed={!!t.removedAt} pinned={t.pinned} locked={t.locked} /></li>)}</ul></Card>
        <Card><CardHeader title="Restricted accounts" /><ul className="px-5 pb-5 space-y-2 text-sm">{restricted.map((p) => <li key={p.userId} className="flex justify-between"><span>{p.user.name} <span className="text-muted">until {p.communityRestrictedUntil!.toLocaleDateString("en-IN")}</span></span><ModActions targetType="USER" targetId={p.userId} unrestrict /></li>)}{!restricted.length && <li className="text-muted">None</li>}</ul>
          <p className="px-5 pb-5 text-xs text-muted">Guidelines, blocked words and private-messaging settings live in Platform settings → Community.</p></Card>
      </div>
    </div>
  );
}
