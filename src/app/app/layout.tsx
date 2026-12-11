import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { CandidateNav } from "@/components/candidate/nav";

export const dynamic = "force-dynamic";

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const actor = await candidatePage();
  const unread = await prisma.notification.count({ where: { userId: actor.id, readAt: null } });
  return <CandidateNav unread={unread}>{children}</CandidateNav>;
}
