import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, Badge } from "@/components/ui";
import { BankTools, EditQuestion } from "./client";

export default async function Bank({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  await staffPage("quizzes.manage");
  const { q } = await searchParams;
  const bank = await prisma.questionBank.findUnique({ where: { id: (await params).id }, include: { questions: { where: q ? { OR: [{ prompt: { contains: q, mode: "insensitive" } }, { topic: { contains: q, mode: "insensitive" } }] } : {}, orderBy: { createdAt: "desc" } } } });
  if (!bank) notFound();
  return (
    <div className="space-y-5">
      <Link href="/admin/quizzes" className="text-sm text-muted">Quiz Studio</Link>
      <PageTitle title={bank.name} sub={`${bank.questions.length} questions`} />
      <BankTools bankId={bank.id} />
      <form><input name="q" defaultValue={q} placeholder="Search questions" className="h-9 w-72 rounded-lg border border-line bg-surface px-3 text-sm" /></form>
      <Card><ul className="divide-y divide-line">{bank.questions.map((x) => (
        <li key={x.id} className="flex items-start gap-3 px-5 py-3">
          <div className="flex-1 min-w-0"><p className="font-medium">{x.prompt}</p><p className="text-xs text-muted mt-0.5 flex flex-wrap gap-2"><Badge>{x.type.toLowerCase()}</Badge><span>{x.difficulty.toLowerCase()}</span>{x.topic && <span>{x.topic}</span>}<span>{x.points} pts · {x.timeLimit}s</span>{x.aiGenerated && <Badge tone="cyan">AI-generated</Badge>}</p></div>
          <EditQuestion bankId={bank.id} q={JSON.parse(JSON.stringify(x))} />
        </li>
      ))}{!bank.questions.length && <li className="px-5 py-8 text-center text-muted text-sm">No questions yet.</li>}</ul></Card>
    </div>
  );
}
