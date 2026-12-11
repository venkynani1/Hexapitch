import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { env } from "@/lib/env";
import { SEGMENTS } from "@/lib/services/segments";
import { PageTitle, Card, CardHeader, Table, Th, Td, StatusBadge, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { fmtDate, pct } from "@/lib/utils";
import { Composer } from "./composer";

export const metadata = { title: "Communications" };
const TF: FieldDef[] = [{ name: "key", label: "Key", type: "text", required: true }, { name: "name", label: "Name", type: "text", required: true }, { name: "category", label: "Category", type: "select", options: ["RECREATIONAL", "OFFICIAL", "SYSTEM"].map((c) => ({ value: c, label: c.toLowerCase() })) }, { name: "subject", label: "Subject", type: "text", full: true }, { name: "body", label: "Body", type: "textarea", hint: "Placeholders: {{name}} {{link}} {{title}} {{body}} {{date}}" }];

export default async function Communications({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string; segment?: string }> }) {
  const actor = await staffPage("communications.send");
  const { tab = "announcements", status, segment } = await searchParams;
  const [anns, templates, emails, opts] = await Promise.all([
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { _count: { select: { receipts: true } }, receipts: { where: { readAt: { not: null } }, select: { userId: true } } } }),
    prisma.emailTemplate.findMany({ orderBy: { name: "asc" } }),
    prisma.emailLog.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 100 }),
    Promise.all([prisma.batch.findMany(), prisma.college.findMany(), prisma.track.findMany(), prisma.house.findMany(), prisma.candidateGroup.findMany()]),
  ]);
  const emailCounts = await prisma.emailLog.groupBy({ by: ["status"], _count: { _all: true } });
  const tabs = [["announcements", "Announcements"], ["outbox", "Email log & outbox"], ["templates", "Templates"]];
  return (
    <div className="space-y-6">
      <PageTitle title="Communication centre" sub={env.smtpHost ? "Email is sent through your SMTP server." : "No SMTP configured — emails are stored in the Outbox for review (demo mode)."} />
      <div className="flex gap-2">{tabs.map(([k, l]) => <Link key={k} href={`/admin/communications?tab=${k}`} className={`rounded-full border px-3 py-1 text-sm ${tab === k ? "border-brand-500 bg-brand-500/15" : "border-line text-muted"}`}>{l}</Link>)}</div>
      {tab === "announcements" && (
        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="xl:col-span-2"><CardHeader title="New announcement" /><div className="px-5 pb-5"><Composer canOfficial={actor.permissions.has("communications.official")} segments={SEGMENTS} initialSegment={segment} options={{ batches: opts[0], colleges: opts[1], tracks: opts[2], houses: opts[3], groups: opts[4] }} /></div></Card>
          <Card className="xl:col-span-3"><CardHeader title="History" />
            <Table className="border-0 rounded-none"><thead><tr><Th>Announcement</Th><Th>Status</Th><Th className="text-right">Delivered</Th><Th className="text-right">Read</Th><Th /></tr></thead>
              <tbody>{anns.map((a) => <tr key={a.id}><Td><p className="font-medium">{a.title}</p><p className="text-xs text-muted flex flex-wrap gap-1.5"><Badge tone={a.category === "OFFICIAL" ? "amber" : "default"}>{a.category.toLowerCase()}</Badge>{a.channels.join(" + ").toLowerCase()} · {a.sentAt ? `sent ${fmtDate(a.sentAt)}` : a.scheduledAt ? `scheduled ${fmtDate(a.scheduledAt)}` : "draft"}</p></Td>
                <Td><StatusBadge status={a.status === "SCHEDULED" ? "QUEUED" : a.status} /></Td><Td className="text-right">{a._count.receipts}</Td><Td className="text-right">{a._count.receipts ? `${pct(a.receipts.length, a._count.receipts)}%` : "—"}</Td>
                <Td className="text-right whitespace-nowrap">{["DRAFT", "SCHEDULED"].includes(a.status) && <><ActionButton url={`/api/admin/announcements/${a.id}/send`} size="sm" confirm="Send now?" success="Sent">Send now</ActionButton><ActionButton url={`/api/admin/announcements/${a.id}/cancel`} size="sm" variant="ghost" success="Cancelled">Cancel</ActionButton></>}</Td></tr>)}</tbody></Table>
          </Card>
        </div>
      )}
      {tab === "outbox" && (
        <Card><CardHeader title="Email delivery" sub={emailCounts.map((c) => `${c.status.toLowerCase()}: ${c._count._all}`).join(" · ")} action={<div className="flex gap-1">{["", "OUTBOX", "SENT", "FAILED"].map((s) => <Link key={s} href={`/admin/communications?tab=outbox${s ? `&status=${s}` : ""}`} className={`rounded-full px-2.5 py-0.5 text-xs border ${status === s || (!status && !s) ? "border-brand-500 bg-brand-500/15" : "border-line text-muted"}`}>{s ? s.toLowerCase() : "all"}</Link>)}</div>} />
          <Table className="border-0 rounded-none"><thead><tr><Th>To</Th><Th>Subject</Th><Th>Category</Th><Th>Status</Th><Th>When</Th><Th /></tr></thead>
            <tbody>{emails.map((e) => <tr key={e.id}><Td className="whitespace-nowrap">{e.to}</Td><Td><details><summary className="cursor-pointer">{e.subject}</summary><pre className="mt-2 whitespace-pre-wrap text-xs text-muted font-sans max-w-xl">{e.body}</pre></details>{e.error && <p className="text-xs text-rose-500">{e.error}</p>}</Td><Td>{e.category.toLowerCase()}</Td><Td><StatusBadge status={e.status} /></Td><Td className="text-muted whitespace-nowrap">{fmtDate(e.createdAt)}</Td><Td>{e.status === "FAILED" && <ActionButton url={`/api/admin/emails/${e.id}/retry`} size="sm" variant="secondary" success="Retried">Retry</ActionButton>}</Td></tr>)}</tbody></Table>
        </Card>
      )}
      {tab === "templates" && (
        <Card><CardHeader title="Email templates" action={<CrudModal label="New template" title="New template" size="sm" entity="template" fields={TF} initial={{ category: "RECREATIONAL" }} />} />
          <ul className="divide-y divide-line">{templates.map((t) => <li key={t.id} className="flex items-center justify-between px-5 py-3"><div><p className="font-medium">{t.name} <Badge className="ml-1">{t.category.toLowerCase()}</Badge></p><p className="text-sm text-muted">{t.subject}</p></div><CrudModal label="Edit" title={`Edit ${t.name}`} size="sm" variant="ghost" entity="template" id={t.id} fields={TF} initial={t} /></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
