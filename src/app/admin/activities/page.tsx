import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META, STATUS_FLOW } from "@/lib/services/activities";
import { PageTitle, Table, Th, Td, StatusBadge, buttonClass, Badge } from "@/components/ui";
import { fmtDate, cn } from "@/lib/utils";

export const metadata = { title: "Activities" };

export default async function Activities({ searchParams }: { searchParams: Promise<{ status?: string; type?: string; tab?: string; q?: string }> }) {
  await staffPage("activities.manage");
  const f = await searchParams;
  const templates = f.tab === "templates";
  const list = await prisma.activity.findMany({
    where: { isTemplate: templates, ...(f.status ? { status: f.status as never } : {}), ...(f.type ? { type: f.type as never } : {}), ...(f.q ? { title: { contains: f.q, mode: "insensitive" } } : {}) },
    orderBy: [{ startAt: "desc" }, { createdAt: "desc" }], take: 200,
    include: { _count: { select: { registrations: { where: { status: "REGISTERED" } }, submissions: true } } },
  });
  const counts = await prisma.activity.groupBy({ by: ["status"], where: { isTemplate: false }, _count: { _all: true } });
  const link = (p: Record<string, string | undefined>) => `/admin/activities?${new URLSearchParams(Object.entries({ ...f, ...p }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <div>
      <PageTitle title="Activities" sub="Every quiz, game, event and challenge — from draft to archive." action={<Link href="/admin/activities/new" className={buttonClass("primary")}>New activity</Link>} />
      <div className="flex flex-wrap gap-2 mb-4">
        <Link href="/admin/activities" className={cn("rounded-full border px-3 py-1 text-sm", !templates && !f.status ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>All</Link>
        {STATUS_FLOW.map((s) => <Link key={s} href={link({ status: s, tab: undefined })} className={cn("rounded-full border px-3 py-1 text-sm", f.status === s ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>{s.replace(/_/g, " ").toLowerCase()} <span className="text-xs">{counts.find((c) => c.status === s)?._count._all ?? 0}</span></Link>)}
        <Link href="/admin/activities?tab=templates" className={cn("rounded-full border px-3 py-1 text-sm", templates ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>Templates</Link>
      </div>
      <form className="flex gap-2 mb-4"><input name="q" defaultValue={f.q} placeholder="Search titles" className="h-9 w-64 rounded-lg border border-line bg-surface px-3 text-sm" />
        <select name="type" defaultValue={f.type ?? ""} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"><option value="">All types</option>{Object.entries(ACTIVITY_TYPE_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select>
        {f.status && <input type="hidden" name="status" value={f.status} />}{templates && <input type="hidden" name="tab" value="templates" />}<button className={buttonClass("secondary", "sm") + " h-9"}>Filter</button></form>
      <Table>
        <thead><tr><Th>Activity</Th><Th>Type</Th><Th>Status</Th><Th>Starts</Th><Th className="text-right">Registered</Th><Th className="text-right">Submissions</Th><Th /></tr></thead>
        <tbody>
          {list.map((a) => (
            <tr key={a.id} className="hover:bg-surface2/50">
              <Td><Link href={templates ? `/admin/activities/new?template=${a.id}` : `/admin/activities/${a.id}`} className="font-medium hover:text-brand-400">{a.templateName ?? a.title}</Link>{a.isDemo && <Badge className="ml-2">demo</Badge>}</Td>
              <Td className="text-muted whitespace-nowrap">{ACTIVITY_TYPE_META[a.type].label}</Td>
              <Td>{templates ? <Badge>template</Badge> : <StatusBadge status={a.status} />}</Td>
              <Td className="whitespace-nowrap text-muted">{fmtDate(a.startAt)}</Td>
              <Td className="text-right tabular-nums">{a._count.registrations}{a.maxParticipants ? `/${a.maxParticipants}` : ""}</Td>
              <Td className="text-right tabular-nums">{ACTIVITY_TYPE_META[a.type].submission ? a._count.submissions : "—"}</Td>
              <Td className="text-right whitespace-nowrap">{templates ? <Link className="text-sm text-brand-400" href={`/admin/activities/new?template=${a.id}`}>Use template</Link> : <Link className="text-sm text-brand-400" href={`/admin/activities/${a.id}/edit`}>Edit</Link>}</Td>
            </tr>
          ))}
          {!list.length && <tr><Td colSpan={7} className="py-10 text-center text-muted">{templates ? "No templates yet. Save any activity as a template from its wizard." : "No activities match."}</Td></tr>}
        </tbody>
      </Table>
    </div>
  );
}
