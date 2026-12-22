import { after } from "next/server";
import { prisma } from "@/lib/db";
import { maybeRunAutomation } from "@/lib/services/automation";
import { candidatePage } from "@/lib/page-auth";
import { CandidateNav } from "@/components/candidate/nav";

export const dynamic = "force-dynamic";

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const actor = await candidatePage();
  after(() => maybeRunAutomation().catch((e) => console.error("automation", e)));
  const unread = await prisma.notification.count({ where: { userId: actor.id, readAt: null } });
  return <CandidateNav unread={unread}>{children}</CandidateNav>;
}
