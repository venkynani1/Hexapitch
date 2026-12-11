import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { QUIZ_MODES } from "@/lib/services/quiz";
import { PageTitle } from "@/components/ui";
import { QuizBuilder } from "../builder";

export default async function NewQuiz() {
  await staffPage("quizzes.manage");
  const qs = await prisma.question.findMany({ include: { bank: true }, orderBy: { createdAt: "desc" } });
  return <div><PageTitle title="New quiz" /><QuizBuilder modes={QUIZ_MODES} questions={qs.map((q) => ({ id: q.id, prompt: q.prompt, type: q.type, topic: q.topic, difficulty: q.difficulty, bank: q.bank.name }))} /></div>;
}
