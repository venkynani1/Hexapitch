import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { QUIZ_MODES, questionAnalytics } from "@/lib/services/quiz";
import { PageTitle, Card, CardHeader, Table, Th, Td, buttonClass } from "@/components/ui";
import { QuizBuilder } from "../builder";
import { HostButton } from "../host-button";

export default async function EditQuiz({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("quizzes.manage");
  const quiz = await prisma.quiz.findUnique({ where: { id: (await params).id }, include: { questions: { orderBy: { order: "asc" } } } });
  if (!quiz) notFound();
  const [qs, stats] = await Promise.all([prisma.question.findMany({ include: { bank: true } }), questionAnalytics(quiz.id)]);
  return (
    <div className="space-y-6">
      <PageTitle title={quiz.title} action={<><HostButton quizId={quiz.id} disabled={quiz.mode === "PRACTICE"} /><a className={buttonClass("secondary", "sm")} href={`/api/admin/quizzes/${quiz.id}/export`}>Export results</a></>} />
      <QuizBuilder modes={QUIZ_MODES} questions={qs.map((q) => ({ id: q.id, prompt: q.prompt, type: q.type, topic: q.topic, difficulty: q.difficulty, bank: q.bank.name }))}
        initial={{ id: quiz.id, title: quiz.title, description: quiz.description ?? "", mode: quiz.mode, settings: { randomizeQuestions: false, randomizeOptions: true, speedBonus: true, showExplanations: true, lives: 3, ...(quiz.settings as object) }, questionIds: quiz.questions.map((q) => q.questionId) }} />
      <Card><CardHeader title="Question-level performance" sub="From live sessions" />
        <Table className="border-0 rounded-none"><thead><tr><Th>Question</Th><Th>Difficulty</Th><Th className="text-right">Responses</Th><Th className="text-right">Correct</Th><Th className="text-right">Avg time</Th></tr></thead>
          <tbody>{stats.map((s) => <tr key={s.questionId}><Td className="max-w-md truncate">{s.prompt}</Td><Td>{s.difficulty.toLowerCase()}</Td><Td className="text-right">{s.responses}</Td><Td className="text-right">{s.correctRate != null ? `${s.correctRate}%` : "—"}</Td><Td className="text-right">{s.avgMs != null ? `${(s.avgMs / 1000).toFixed(1)} s` : "—"}</Td></tr>)}</tbody>
        </Table>
      </Card>
    </div>
  );
}
