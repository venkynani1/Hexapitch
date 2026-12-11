import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, CardHeader, Table, Th, Td, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { ResourceUpload } from "./upload";

export const metadata = { title: "Learning Hub" };

export default async function Learning() {
  await staffPage("learning.manage");
  const [paths, resources, tracks, rubrics] = await Promise.all([
    prisma.learningPathway.findMany({ orderBy: { createdAt: "asc" } }), prisma.learningResource.findMany({ orderBy: [{ pathwayId: "asc" }, { order: "asc" }], include: { pathway: true, _count: { select: { completions: true } } } }),
    prisma.track.findMany(), prisma.rubric.findMany({ orderBy: { name: "asc" } }),
  ]);
  const RES: FieldDef[] = [
    { name: "title", label: "Title", type: "text", required: true }, { name: "kind", label: "Kind", type: "select", options: ["LINK", "VIDEO", "DOCUMENT", "PDF", "PRESENTATION", "EXERCISE", "REFERENCE"].map((k) => ({ value: k, label: k.toLowerCase() })) },
    { name: "url", label: "Link", type: "url", hint: "Or upload a file below and paste its ID" }, { name: "fileId", label: "Uploaded file ID", type: "text" }, { name: "topic", label: "Topic", type: "text" },
    { name: "pathwayId", label: "Pathway", type: "select", options: [{ value: "", label: "None" }, ...paths.map((p) => ({ value: p.id, label: p.title }))] },
    { name: "order", label: "Order", type: "number" }, { name: "xpReward", label: "XP on completion", type: "number" }, { name: "description", label: "Description", type: "textarea" }, { name: "published", label: "Published", type: "checkbox" },
  ];
  const PATH: FieldDef[] = [{ name: "title", label: "Title", type: "text", required: true }, { name: "trackId", label: "Track", type: "select", options: [{ value: "", label: "All tracks" }, ...tracks.map((t) => ({ value: t.id, label: t.name }))] }, { name: "description", label: "Description", type: "textarea" }];
  const RUB: FieldDef[] = [{ name: "name", label: "Name", type: "text", required: true }, { name: "criteria", label: "Criteria", type: "rows", columns: [{ name: "key", label: "key", type: "text" }, { name: "label", label: "Label", type: "text" }, { name: "max", label: "Max score", type: "number" }, { name: "weight", label: "Weight %", type: "number" }], hint: "Weights are relative; totals are normalised to 100" }];
  return (
    <div className="space-y-6">
      <PageTitle title="Learning Hub" sub="Resources, self-learning pathways and evaluation rubrics. Challenges and hackathons are created as activities." action={<><CrudModal label="New pathway" title="New pathway" variant="secondary" entity="pathway" fields={PATH} /><CrudModal label="New resource" title="New learning resource" entity="resource" fields={RES} initial={{ kind: "LINK", order: 0, xpReward: 5, published: true }} /></>} />
      <ResourceUpload />
      <Card><CardHeader title="Resources" />
        <Table className="border-0 rounded-none"><thead><tr><Th>Title</Th><Th>Kind</Th><Th>Pathway</Th><Th className="text-right">Completions</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{resources.map((r) => <tr key={r.id}><Td><p className="font-medium">{r.title}</p><p className="text-xs text-muted truncate max-w-sm">{r.url ?? (r.fileId ? "Uploaded file" : "")}</p></Td><Td>{r.kind.toLowerCase()}</Td><Td>{r.pathway?.title ?? "—"}</Td><Td className="text-right">{r._count.completions}</Td><Td>{r.published ? <Badge tone="green">published</Badge> : <Badge>hidden</Badge>}</Td>
            <Td className="whitespace-nowrap text-right"><CrudModal label="Edit" title="Edit resource" size="sm" variant="ghost" entity="resource" id={r.id} fields={RES} initial={{ ...r, pathwayId: r.pathwayId ?? "" }} /><ActionButton method="DELETE" url={`/api/admin/crud/resource/${r.id}`} size="sm" variant="ghost" confirm="Delete this resource?">Delete</ActionButton></Td></tr>)}</tbody>
        </Table>
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        <Card><CardHeader title="Pathways" /><ul className="px-5 pb-5 space-y-2">{paths.map((p) => <li key={p.id} className="flex items-center justify-between"><span>{p.title}</span><CrudModal label="Edit" title="Edit pathway" size="sm" variant="ghost" entity="pathway" id={p.id} fields={PATH} initial={{ ...p, trackId: p.trackId ?? "" }} /></li>)}</ul></Card>
        <Card><CardHeader title="Evaluation rubrics" action={<CrudModal label="New rubric" title="New rubric" size="sm" variant="secondary" entity="rubric" fields={RUB} initial={{ criteria: [{ key: "innovation", label: "Innovation", max: 10, weight: 25 }] }} />} />
          <ul className="px-5 pb-5 space-y-2">{rubrics.map((r) => <li key={r.id} className="flex items-center justify-between"><span>{r.name} <span className="text-xs text-muted">({(r.criteria as unknown[]).length} criteria)</span></span><CrudModal label="Edit" title="Edit rubric" size="sm" variant="ghost" entity="rubric" id={r.id} fields={RUB} initial={r} /></li>)}</ul></Card>
      </div>
    </div>
  );
}
