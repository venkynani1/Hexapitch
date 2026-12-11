import { candidatePage } from "@/lib/page-auth";
import { QuizPlayer } from "./player";

export const metadata = { title: "Live quiz" };

export default async function Page({ params }: { params: Promise<{ sessionId: string }> }) {
  await candidatePage();
  const { sessionId } = await params;
  return <QuizPlayer sessionId={sessionId} />;
}
