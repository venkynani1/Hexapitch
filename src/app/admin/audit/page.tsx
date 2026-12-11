import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Table, Th, Td, Button } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Audit logs" };

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await staffPage("audit.view");
  const { q, page = "1" } = await searchParams;
  const p = Math.max(1, Number(page));
  const where = q ? { OR: [{ action: { contains: q } }, { entityType: { contains: q } }, { actor: { name: { contains: q, mode: "insensitive" as const } } }] } : {};
  const [logs, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (p - 1) * 100, take: 100, include: { actor: true, subject: true } }), prisma.auditLog.count({ where })]);
  return (
    <div>
      <PageTitle title="Audit logs" sub={`${total.toLocaleString()} entries — every administrative action and sensitive change.`} />
      <form className="mb-4"><input name="q" defaultValue={q} placeholder="Filter by action, entity or admin" className="h-9 w-80 rounded-lg border border-line bg-surface px-3 text-sm" /></form>
      <Table><thead><tr><Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Entity</Th><Th>Subject</Th><Th>Details</Th></tr></thead>
        <tbody>{logs.map((l) => <tr key={l.id}><Td className="whitespace-nowrap text-muted">{fmtDate(l.createdAt)}</Td><Td>{l.actor?.name ?? "system"}</Td><Td className="font-mono text-xs">{l.action}</Td><Td className="text-xs">{l.entityType}{l.entityId ? ` · ${l.entityId.slice(-8)}` : ""}</Td><Td>{l.subject && (l.subject.role === "CANDIDATE" ? <Link className="hover:text-brand-400" href={`/admin/candidates/${l.subject.id}`}>{l.subject.name}</Link> : l.subject.name)}</Td><Td className="text-xs text-muted max-w-xs truncate">{l.meta ? JSON.stringify(l.meta) : ""}</Td></tr>)}</tbody></Table>
      <div className="mt-3 flex justify-end gap-2">{p > 1 && <Link href={`/admin/audit?page=${p - 1}${q ? `&q=${q}` : ""}`}><Button size="sm" variant="secondary">Newer</Button></Link>}{p * 100 < total && <Link href={`/admin/audit?page=${p + 1}${q ? `&q=${q}` : ""}`}><Button size="sm" variant="secondary">Older</Button></Link>}</div>
    </div>
  );
}
