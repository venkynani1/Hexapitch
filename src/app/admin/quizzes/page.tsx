import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { QUIZ_MODES } from "@/lib/services/quiz";
import { PageTitle, Card, CardHeader, Table, Th, Td, Badge, buttonClass } from "@/components/ui";
import { CrudModal } from "@/components/admin/crud-form";
import { HostButton } from "./host-button";

export const metadata = { title: "Quiz Studio" };

export default async function Quizzes() {
  await staffPage("quizzes.manage");
  const [quizzes, banks] = await Promise.all([
    prisma.quiz.findMany({ orderBy: { updatedAt: "desc" }, include: { _count: { select: { questions: true, sessions: true, attempts: true, activities: true } } } }),
    prisma.questionBank.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { questions: true } } } }),
  ]);
  return (
    <div className="space-y-6">
      <PageTitle title="Quiz Studio" sub="Question banks, quizzes in eight modes, live hosting and analytics." action={<Link href="/admin/quizzes/new" className={buttonClass("primary")}>New quiz</Link>} />
      <Card><CardHeader title="Quizzes" />
        <Table className="border-0 rounded-none"><thead><tr><Th>Quiz</Th><Th>Mode</Th><Th className="text-right">Questions</Th><Th className="text-right">Live sessions</Th><Th className="text-right">Attempts</Th><Th /></tr></thead>
          <tbody>{quizzes.map((q) => <tr key={q.id}><Td><Link href={`/admin/quizzes/${q.id}`} className="font-medium hover:text-brand-400">{q.title}</Link></Td><Td><Badge>{q.mode.toLowerCase()}</Badge></Td><Td className="text-right">{q._count.questions}</Td><Td className="text-right">{q._count.sessions}</Td><Td className="text-right">{q._count.attempts}</Td><Td className="text-right whitespace-nowrap"><HostButton quizId={q.id} disabled={!q._count.questions || q.mode === "PRACTICE"} /></Td></tr>)}</tbody>
        </Table>
      </Card>
      <Card><CardHeader title="Question banks" action={<CrudModal label="New bank" title="New question bank" size="sm" variant="secondary" entity="bank" fields={[{ name: "name", label: "Name", type: "text", required: true }, { name: "description", label: "Description", type: "textarea" }]} />} />
        <div className="px-5 pb-5 grid gap-3 md:grid-cols-3">{banks.map((b) => <Link key={b.id} href={`/admin/quizzes/banks/${b.id}`} className="rounded-xl border border-line p-4 hover:border-brand-500/50"><p className="font-medium">{b.name}</p><p className="text-sm text-muted">{b._count.questions} questions</p>{b.description && <p className="text-xs text-muted mt-1 line-clamp-2">{b.description}</p>}</Link>)}</div>
      </Card>
      <Card className="p-5"><p className="font-medium mb-2">Modes</p><dl className="grid gap-2 md:grid-cols-2 text-sm">{Object.entries(QUIZ_MODES).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="font-medium w-24 shrink-0">{k.toLowerCase()}</dt><dd className="text-muted">{v}</dd></div>)}</dl></Card>
    </div>
  );
}
