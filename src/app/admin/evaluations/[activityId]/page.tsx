import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { assertEvaluator, type Criterion } from "@/lib/services/learning";
import { signedFileUrl } from "@/lib/storage";
import { PageTitle, Card, StatusBadge, Badge } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { ScoreForm } from "./score-form";

export default async function Board({ params }: { params: Promise<{ activityId: string }> }) {
  const actor = await staffPage("evaluations.manage", "evaluations.score");
  const { activityId } = await params;
  await assertEvaluator(activityId, actor).catch(() => notFound());
  const a = await prisma.activity.findUnique({ where: { id: activityId }, include: { rubric: true, teams: true } });
  if (!a) notFound();
  const subs = await prisma.submission.findMany({ where: { activityId }, include: { user: { include: { profile: true } }, evaluations: { include: { evaluator: true } } }, orderBy: { submittedAt: "asc" } });
  const criteria = (a.rubric?.criteria ?? []) as Criterion[];
  const manager = actor.permissions.has("evaluations.manage");
  const teams = new Map(a.teams.map((t) => [t.id, t.name]));
  return (
    <div className="space-y-5">
      <Link href="/admin/evaluations" className="text-sm text-muted">Evaluations</Link>
      <PageTitle title={a.title} sub={`${subs.length} submissions · rubric: ${a.rubric?.name ?? "none"}`} action={manager ? <>
        <ActionButton url={`/api/admin/evaluations/consolidate/${a.id}`} variant="secondary" success="Scores consolidated">Consolidate scores</ActionButton>
        <Link href={`/admin/activities/${a.id}`} className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold hover:bg-surface2">Publish results from activity</Link></> : undefined} />
      {manager && <p className="text-sm text-muted">Consolidation averages all submitted evaluations per entry. Then mark the activity completed and publish results to rank and reward participants.</p>}
      {!criteria.length && <p className="rounded-xl bg-amber-500/10 px-4 py-2 text-sm">Attach a rubric to this activity before evaluating.</p>}
      <div className="space-y-4">
        {subs.map((s) => {
          const mine = s.evaluations.find((e) => e.evaluatorId === actor.id);
          const links = (s.links as { kind: string; url: string }[]) ?? [];
          return (
            <Card key={s.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-display text-lg font-semibold">{s.title}</p><p className="text-sm text-muted">{s.teamId ? `Team ${teams.get(s.teamId)} · ` : ""}{s.user.profile?.displayName ?? s.user.name}</p></div>
                <div className="flex gap-2"><StatusBadge status={s.status} />{s.finalScore != null && <Badge tone="green">Final {s.finalScore}</Badge>}</div>
              </div>
              {s.text && <p className="prose-hv mt-3 text-sm text-fg/90 max-h-48 overflow-y-auto">{s.text}</p>}
              <div className="mt-2 flex flex-wrap gap-3 text-sm">{links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:underline">{l.kind.toLowerCase()}</a>)}{s.fileId && <a href={signedFileUrl(s.fileId)} className="text-brand-400 hover:underline">Download file</a>}</div>
              {manager && s.evaluations.length > 0 && <ul className="mt-3 text-xs text-muted space-y-0.5">{s.evaluations.map((e) => <li key={e.id}>{e.evaluator.name}: {e.status === "SUBMITTED" ? `${e.total}/100` : "draft"}{e.feedback ? ` — “${e.feedback}”` : ""}</li>)}</ul>}
              {criteria.length > 0 && (actor.permissions.has("evaluations.score") || manager) && <div className="mt-4 border-t border-line pt-4"><ScoreForm submissionId={s.id} criteria={criteria} initial={mine ? { scores: mine.scores as Record<string, number>, feedback: mine.feedback ?? "", status: mine.status } : null} locked={!!a.resultsPublishedAt} /></div>}
            </Card>
          );
        })}
        {!subs.length && <Card className="p-8 text-center text-muted">No submissions yet.</Card>}
      </div>
    </div>
  );
}
