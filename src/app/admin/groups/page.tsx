import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Table, Th, Td } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { AddByEmail } from "./add";

export const metadata = { title: "Candidate groups" };
const F: FieldDef[] = [{ name: "name", label: "Name", type: "text", required: true }, { name: "description", label: "Description", type: "textarea" }];

export default async function Groups() {
  await staffPage("groups.manage");
  const [groups, batches, colleges, tracks] = await Promise.all([prisma.candidateGroup.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { members: true } } } }), prisma.batch.findMany({ include: { _count: { select: { candidates: true } } } }), prisma.college.findMany({ include: { _count: { select: { candidates: true } } } }), prisma.track.findMany({ include: { _count: { select: { candidates: true } } } })]);
  return (
    <div className="space-y-6">
      <PageTitle title="Candidate groups" sub="Custom groups for targeting activities and communications. Add members here or from the Candidates bulk actions." action={<CrudModal label="New group" title="New group" entity="group" fields={F} />} />
      <Table><thead><tr><Th>Group</Th><Th className="text-right">Members</Th><Th>Add members</Th><Th /></tr></thead>
        <tbody>{groups.map((g) => <tr key={g.id}><Td><Link href={`/admin/candidates?groupId=${g.id}`} className="font-medium hover:text-brand-400">{g.name}</Link><p className="text-xs text-muted">{g.description}</p></Td><Td className="text-right">{g._count.members}</Td><Td><AddByEmail groupId={g.id} /></Td>
          <Td className="text-right whitespace-nowrap"><CrudModal label="Edit" title="Edit group" size="sm" variant="ghost" entity="group" id={g.id} fields={F} initial={g} /><ActionButton method="DELETE" url={`/api/admin/crud/group/${g.id}`} size="sm" variant="ghost" confirm="Delete this group? Members are not deleted.">Delete</ActionButton></Td></tr>)}</tbody></Table>
      <div className="grid gap-6 md:grid-cols-3">
        {([["Batches", batches, "batch", [{ name: "name", label: "Name", type: "text", required: true }, { name: "startDate", label: "Start date", type: "date" }]], ["Colleges", colleges, "college", [{ name: "name", label: "Name", type: "text", required: true }, { name: "city", label: "City", type: "text" }]], ["Tracks", tracks, "track", [{ name: "name", label: "Name", type: "text", required: true }]]] as const).map(([title, rows, entity, fields]) => (
          <div key={title}><div className="flex items-center justify-between mb-2"><p className="font-display font-semibold">{title}</p><CrudModal label="Add" title={`New ${entity}`} size="sm" variant="secondary" entity={entity} fields={fields as unknown as FieldDef[]} /></div>
            <ul className="rounded-2xl border border-line bg-surface divide-y divide-line text-sm">{(rows as { id: string; name: string; _count: { candidates: number } }[]).map((r) => <li key={r.id} className="flex justify-between px-4 py-2"><span>{r.name}</span><span className="text-muted">{r._count.candidates}</span></li>)}</ul></div>
        ))}
      </div>
    </div>
  );
}
