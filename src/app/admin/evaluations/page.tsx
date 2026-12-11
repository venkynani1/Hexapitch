import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Table, Th, Td, StatusBadge, Empty, Card } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Evaluations" };

export default async function Evaluations() {
  const actor = await staffPage("evaluations.manage", "evaluations.score");
  const all = actor.permissions.has("evaluations.manage");
  const acts = await prisma.activity.findMany({
    where: { isTemplate: false, type: { in: ["CODING_CHALLENGE", "HACKATHON", "DESIGNATHON", "INNOVATION_PITCH", "FILE_SUBMISSION", "VIDEO_SUBMISSION"] }, status: { not: "DRAFT" }, ...(all ? {} : { staff: { some: { userId: actor.id, role: "EVALUATOR" } } }) },
    include: { rubric: true, submissions: { include: { evaluations: true } } }, orderBy: { endAt: "desc" },
  });
  return (
    <div>
      <PageTitle title="Evaluations" sub={all ? "All competitions with submissions." : "Competitions you're assigned to evaluate."} />
      {acts.length ? (
        <Table><thead><tr><Th>Competition</Th><Th>Status</Th><Th>Deadline</Th><Th>Rubric</Th><Th className="text-right">Submissions</Th><Th className="text-right">{all ? "Fully reviewed" : "Your reviews"}</Th></tr></thead>
          <tbody>{acts.map((a) => {
            const mine = a.submissions.filter((s) => s.evaluations.some((e) => e.evaluatorId === actor.id && e.status === "SUBMITTED")).length;
            const reviewed = a.submissions.filter((s) => s.evaluations.some((e) => e.status === "SUBMITTED")).length;
            return <tr key={a.id}><Td><Link href={`/admin/evaluations/${a.id}`} className="font-medium hover:text-brand-400">{a.title}</Link></Td><Td><StatusBadge status={a.status} /></Td><Td className="text-muted">{fmtDate(a.endAt)}</Td><Td>{a.rubric?.name ?? <span className="text-rose-400">none</span>}</Td><Td className="text-right">{a.submissions.length}</Td><Td className="text-right">{all ? reviewed : mine}/{a.submissions.length}</Td></tr>;
          })}</tbody></Table>
      ) : <Card><Empty title="Nothing to evaluate" body="When you're assigned to a competition, it appears here." /></Card>}
    </div>
  );
}
