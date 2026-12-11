import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { IMPORT_FIELDS } from "@/lib/services/candidates";
import { PageTitle, Card, CardHeader, Table, Th, Td, StatusBadge } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { ImportWizard } from "./wizard";

export const metadata = { title: "Bulk upload" };

export default async function ImportPage() {
  await staffPage("candidates.manage");
  const jobs = await prisma.importJob.findMany({ orderBy: { createdAt: "desc" }, take: 10 });
  const inviteStats = await prisma.user.groupBy({ by: ["status"], where: { role: "CANDIDATE" }, _count: { _all: true } });
  return (
    <div className="space-y-6">
      <PageTitle title="Bulk upload" sub="Create or update candidate accounts from Excel or CSV. Re-uploading an existing email updates that candidate instead of duplicating it." />
      <ImportWizard fields={IMPORT_FIELDS.map((f) => ({ key: f.key, label: f.label, required: "required" in f && !!f.required }))} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Recent imports" />
          <Table className="border-0 rounded-none"><thead><tr><Th>File</Th><Th>Date</Th><Th>Status</Th><Th className="text-right">Created</Th><Th className="text-right">Updated</Th><Th className="text-right">Failed</Th><Th /></tr></thead>
            <tbody>{jobs.map((j) => <tr key={j.id}><Td>{j.fileName}</Td><Td className="text-muted">{fmtDate(j.createdAt)}</Td><Td><StatusBadge status={j.status === "COMPLETED" ? "FULFILLED" : "PENDING"} label={j.status.toLowerCase()} /></Td><Td className="text-right">{j.createdRows}</Td><Td className="text-right">{j.updatedRows}</Td><Td className="text-right">{j.failedRows}</Td><Td>{j.status === "COMPLETED" && <a className="text-brand-400 text-sm" href={`/api/admin/import/${j.id}/report`}>Report</a>}</Td></tr>)}
              {!jobs.length && <tr><Td colSpan={7} className="text-muted">No imports yet.</Td></tr>}</tbody>
          </Table>
        </Card>
        <Card><CardHeader title="Activation status" sub="All candidate accounts" />
          <ul className="px-5 pb-5 space-y-2 text-sm">{inviteStats.map((s) => <li key={s.status} className="flex justify-between"><StatusBadge status={s.status} label={s.status === "INVITED" ? "Invited, not activated" : undefined} /><span className="tabular-nums">{s._count._all}</span></li>)}</ul>
          <p className="px-5 pb-5 text-xs text-muted">Resend invitations in bulk from the Candidates page (filter by “Not activated”).</p>
        </Card>
      </div>
    </div>
  );
}
