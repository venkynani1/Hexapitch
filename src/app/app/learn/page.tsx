import Link from "next/link";
import { BookOpen, Code2, FileText, Link2, PlayCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { visibleActivities, ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { PageTitle, Card, CardHeader, Progress, Badge } from "@/components/ui";
import { ActivityCard } from "@/components/candidate/activity-card";
import { signedFileUrl } from "@/lib/storage";
import { CompleteButton } from "./complete";

export const metadata = { title: "Learning Hub" };
const ICON: Record<string, typeof BookOpen> = { VIDEO: PlayCircle, EXERCISE: Code2, DOCUMENT: FileText, PDF: FileText, PRESENTATION: FileText, LINK: Link2, REFERENCE: BookOpen };

export default async function Learn() {
  const actor = await candidatePage();
  const [pathways, loose, done, acts] = await Promise.all([
    prisma.learningPathway.findMany({ include: { resources: { where: { published: true }, orderBy: { order: "asc" } } }, orderBy: { createdAt: "asc" } }),
    prisma.learningResource.findMany({ where: { published: true, pathwayId: null }, orderBy: { createdAt: "desc" } }),
    prisma.resourceCompletion.findMany({ where: { userId: actor.id } }),
    visibleActivities(actor.id),
  ]);
  const doneSet = new Set(done.map((d) => d.resourceId));
  const challenges = acts.filter((a) => (ACTIVITY_TYPE_META[a.type].group === "Build" || ACTIVITY_TYPE_META[a.type].group === "Learn") && !["COMPLETED", "RESULTS_PUBLISHED"].includes(a.status));
  const Res = ({ r }: { r: (typeof loose)[number] }) => {
    const I = ICON[r.kind] ?? BookOpen;
    const href = r.fileId ? signedFileUrl(r.fileId, 3600) : r.url;
    return (
      <li className="flex items-center gap-3 py-3">
        <div className="hex grid h-10 w-10 shrink-0 place-items-center bg-surface2"><I className="h-5 w-5 text-brand-400" /></div>
        <div className="min-w-0 flex-1">
          {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-brand-300">{r.title}</a> : <p className="font-medium">{r.title}</p>}
          <p className="text-xs text-muted">{r.kind.toLowerCase()}{r.topic ? ` · ${r.topic}` : ""} · +{r.xpReward} XP</p>
          {r.description && <p className="text-sm text-muted mt-0.5">{r.description}</p>}
        </div>
        <CompleteButton id={r.id} done={doneSet.has(r.id)} />
      </li>
    );
  };
  return (
    <div className="space-y-8">
      <PageTitle title="Learning Hub" sub="Short, useful things to explore before Day One. Pick what interests you." />
      {challenges.length > 0 && <section><h2 className="font-display text-lg font-semibold mb-3">Challenges and live sessions</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{challenges.map((a) => <ActivityCard key={a.id} a={a} />)}</div></section>}
      {pathways.map((p) => {
        const n = p.resources.filter((r) => doneSet.has(r.id)).length;
        return (
          <Card key={p.id}>
            <CardHeader title={p.title} sub={p.description} action={<Badge tone="cyan">{n}/{p.resources.length}</Badge>} />
            <div className="px-5"><Progress value={p.resources.length ? n / p.resources.length : 0} /></div>
            <ul className="px-5 pb-2 divide-y divide-line">{p.resources.map((r) => <Res key={r.id} r={r} />)}</ul>
          </Card>
        );
      })}
      {loose.length > 0 && <Card><CardHeader title="More resources" /><ul className="px-5 pb-2 divide-y divide-line">{loose.map((r) => <Res key={r.id} r={r} />)}</ul></Card>}
      {!pathways.length && !loose.length && <p className="text-muted">Resources will appear here soon. Meanwhile, try a <Link href="/app/play" className="text-brand-400 underline">game</Link>.</p>}
    </div>
  );
}
