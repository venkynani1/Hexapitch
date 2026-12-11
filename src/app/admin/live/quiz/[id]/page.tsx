import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { HostConsole } from "./console";

export const metadata = { title: "Host console" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("activities.host", "activities.manage", "quizzes.manage");
  const s = await prisma.quizSession.findUnique({ where: { id: (await params).id } });
  if (!s) notFound();
  return <HostConsole sessionId={s.id} />;
}
