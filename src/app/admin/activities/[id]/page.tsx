import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META, STATUS_FLOW } from "@/lib/services/activities";
import { PageTitle, Card, CardHeader, Stat, StatusBadge, Badge, buttonClass } from "@/components/ui";
import { fmtDate, pct, cn } from "@/lib/utils";
import { Lifecycle, Participants, QuizLauncher, GameResultsUpload, Danger } from "./client";
import { assertCanHost } from "@/lib/services/activities";

export default async function ManageActivity({ params }: { params: Promise<{ id: string }> }) {
  const actor = await staffPage("activities.manage", "activities.host");
  const { id } = await params;
  await assertCanHost(id, actor).catch(() => notFound());
  const a = await prisma.activity.findUnique({ where: { id }, include: { quiz: true, game: true, rubric: true, staff: { include: { user: true } }, teams: { include: { members: true } }, quizSessions: { orderBy: { createdAt: "desc" }, take: 5 } } });
  if (!a) notFound();
  const regs = await prisma.registration.findMany({ where: { activityId: id }, include: { user: { include: { profile: { include: { college: true, house: true } } } } }, orderBy: [{ status: "asc" }, { createdAt: "asc" }] });
  const [subs, fb] = await Promise.all([prisma.submission.count({ where: { activityId: id } }), prisma.feedback.findMany({ where: { activityId: id }, orderBy: { createdAt: "desc" } })]);
  const meta = ACTIVITY_TYPE_META[a.type];
  const registered = regs.filter((r) => r.status === "REGISTERED");
  const attended = registered.filter((r) => r.attendedAt).length;
  const avg = fb.length ? Math.round((fb.reduce((x, y) => x + y.rating, 0) / fb.length) * 10) / 10 : null;
  const teamName = new Map(a.teams.map((t) => [t.id, t.name]));
  const canManage = actor.permissions.has("activities.manage");
  return (
    <div className="space-y-6">
      <Link href="/admin/activities" className="text-sm text-muted hover:text-fg">Activities</Link>
      <PageTitle title={a.title} sub={<span className="flex flex-wrap items-center gap-2">{meta.label} <StatusBadge status={a.status} />{a.isDemo && <Badge>demo</Badge>}<span>{fmtDate(a.startAt)} – {fmtDate(a.endAt)}</span></span>}
        action={<>{canManage && <Link href={`/admin/activities/${a.id}/edit`} className={buttonClass("secondary")}>Edit</Link>}<a href={`/api/admin/activities/${a.id}/export`} className={buttonClass("secondary")}>Export participants</a><Link href={`/app/activities/${a.id}`} className={buttonClass("ghost")} target="_blank">Candidate view</Link></>} />

      <Card className="p-4"><ol className="flex flex-wrap gap-1.5">{STATUS_FLOW.map((s, i) => { const idx = STATUS_FLOW.indexOf(a.status); return <li key={s} className={cn("rounded-full px-3 py-1 text-xs", i < idx ? "bg-brand-500/15" : i === idx ? "bg-brand-500 text-white font-semibold" : "bg-surface2 text-muted")}>{s.replace(/_/g, " ").toLowerCase()}</li>; })}</ol>
        <div className="mt-3"><Lifecycle id={a.id} status={a.status} canManage={canManage} /></div>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Registered" value={`${registered.length}${a.maxParticipants ? `/${a.maxParticipants}` : ""}`} sub={`${regs.filter((r) => r.status === "WAITLISTED").length} waitlisted`} />
        <Stat label="Attended" value={attended} sub={`${pct(attended, registered.length)}% conversion`} />
        <Stat label="Teams" value={a.teams.length} />
        <Stat label="Submissions" value={meta.submission ? subs : "—"} />
        <Stat label="Feedback" value={avg ? `${avg}/5` : "—"} sub={`${fb.length} responses`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Participants activityId={a.id} rows={regs.map((r) => ({ userId: r.userId, name: r.user.name, display: r.user.profile?.displayName ?? "", college: r.user.profile?.college?.name ?? "", house: r.user.profile?.house?.name ?? "", team: r.teamId ? teamName.get(r.teamId) ?? "" : "", status: r.status, attended: !!r.attendedAt, score: r.score, rank: r.rank }))} canScore={a.status !== "RESULTS_PUBLISHED"} />
        </div>
        <div className="space-y-6">
          {a.quiz && <Card><CardHeader title="Live quiz" sub={a.quiz.title} /><div className="px-5 pb-5 space-y-3"><QuizLauncher activityId={a.id} />
            <ul className="space-y-1.5 text-sm">{a.quizSessions.map((s) => <li key={s.id} className="flex justify-between"><Link className="hover:text-brand-400 font-mono" href={`/admin/live/quiz/${s.id}`}>{s.joinCode}</Link><StatusBadge status={s.status === "ENDED" ? "COMPLETED" : "LIVE"} label={s.status.toLowerCase()} /></li>)}</ul></div></Card>}
          {a.game && <Card><CardHeader title="Game" sub={`${a.game.name} · ${a.game.integrationMode.toLowerCase()}`} /><div className="px-5 pb-5"><GameResultsUpload activityId={a.id} /></div></Card>}
          {meta.submission && <Card><CardHeader title="Submissions & evaluation" /><div className="px-5 pb-5 text-sm space-y-2"><p>{subs} submissions · rubric: {a.rubric?.name ?? <span className="text-rose-400">none set</span>}</p><Link className={buttonClass("secondary", "sm")} href={`/admin/evaluations/${a.id}`}>Open evaluation board</Link></div></Card>}
          <Card><CardHeader title="Staff" /><ul className="px-5 pb-5 text-sm space-y-1">{a.staff.map((s) => <li key={s.userId + s.role} className="flex justify-between"><span>{s.user.name}</span><Badge>{s.role.toLowerCase()}</Badge></li>)}{!a.staff.length && <li className="text-muted">No hosts or evaluators assigned.</li>}</ul></Card>
          {a.teams.length > 0 && <Card><CardHeader title="Teams" /><ul className="px-5 pb-5 text-sm space-y-1">{a.teams.map((t) => <li key={t.id} className="flex justify-between"><span>{t.name} <span className="font-mono text-xs text-muted">{t.joinCode}</span></span><span className="text-muted">{t.members.length}{a.maxTeamSize ? `/${a.maxTeamSize}` : ""}</span></li>)}</ul></Card>}
          {fb.length > 0 && <Card><CardHeader title="Recent feedback" /><ul className="px-5 pb-5 text-sm space-y-2">{fb.filter((f) => f.comment).slice(0, 6).map((f) => <li key={f.id}><span className="text-amber-400">{"★".repeat(f.rating)}</span> {f.comment}</li>)}</ul></Card>}
          {canManage && <Danger id={a.id} status={a.status} />}
        </div>
      </div>
    </div>
  );
}
