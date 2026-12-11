import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { env } from "@/lib/env";
import { PageTitle, Card, CardHeader, Badge } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { Studio } from "./studio";

export const metadata = { title: "AI Engagement Studio" };

export default async function Ai() {
  await staffPage("ai.use");
  const [history, banks] = await Promise.all([prisma.aiGeneration.findMany({ orderBy: { createdAt: "desc" }, take: 15 }), prisma.questionBank.findMany({ orderBy: { name: "asc" } })]);
  const live = !!(env.llmUrl && env.llmKey && env.llmModel);
  return (
    <div className="space-y-6">
      <PageTitle title="AI Engagement Studio" sub={live ? `Generating with ${env.llmModel}. Only your brief is sent — never candidate data.` : "No AI provider configured — using the built-in offline generator. Add LLM_API_URL, LLM_API_KEY and LLM_MODEL to use a live model."} />
      <Studio banks={banks.map((b) => ({ id: b.id, name: b.name }))} />
      <Card><CardHeader title="Recent generations" />
        <ul className="divide-y divide-line">{history.map((h) => <li key={h.id} className="flex justify-between px-5 py-2.5 text-sm"><span>{h.kind.replace(/_/g, " ").toLowerCase()} · {(h.input as { theme?: string }).theme}</span><span className="flex gap-2 text-muted"><Badge tone={h.status === "APPROVED" ? "green" : h.status === "DISCARDED" ? "default" : "amber"}>{h.status.toLowerCase()}</Badge>{h.provider} · {fmtDate(h.createdAt)}</span></li>)}</ul>
      </Card>
    </div>
  );
}
