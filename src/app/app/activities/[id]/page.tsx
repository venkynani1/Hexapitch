import { notFound } from "next/navigation";
import { CalendarClock, Paperclip, Trophy, Users, Zap } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META, checkEligibility } from "@/lib/services/activities";
import { Badge, Card, CardHeader, Table, Td, Th } from "@/components/ui";
import { ActivityCover } from "@/components/candidate/activity-card";
import { fmtDate } from "@/lib/utils";
import { ActivityActions } from "./actions";
import { signedFileUrl } from "@/lib/storage";

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await candidatePage();
  const { id } = await params;
  const a = await prisma.activity.findUnique({ where: { id }, include: { game: true, quiz: { select: { title: true, mode: true } }, rubric: true, _count: { select: { registrations: { where: { status: "REGISTERED" } } } } } });
  if (!a || a.isTemplate || a.status === "DRAFT") notFound();
  const elig = await checkEligibility(a, actor.id);
  if (!elig.ok && a.status !== "ARCHIVED") {
    const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId: id, userId: actor.id } } });
    if (!reg) notFound();
  }
  const [reg, team, submission, feedback, liveSession, results, attempt] = await Promise.all([
    prisma.registration.findUnique({ where: { activityId_userId: { activityId: id, userId: actor.id } } }),
    prisma.team.findFirst({ where: { activityId: id, members: { some: { userId: actor.id } } }, include: { members: { include: { user: { include: { profile: true } } } } } }),
    prisma.submission.findUnique({ where: { activityId_userId: { activityId: id, userId: actor.id } }, include: { evaluations: { where: { status: "SUBMITTED" }, select: { feedback: true } } } }),
    prisma.feedback.findUnique({ where: { activityId_userId: { activityId: id, userId: actor.id } } }),
    prisma.quizSession.findFirst({ where: { activityId: id, status: { not: "ENDED" } }, orderBy: { createdAt: "desc" } }),
    a.status === "RESULTS_PUBLISHED" ? prisma.registration.findMany({ where: { activityId: id, rank: { not: null }, user: { profile: { showOnLeaderboard: true } } }, orderBy: { rank: "asc" }, take: 10, include: { user: { include: { profile: true } } } }) : [],
    a.type === "SELF_PACED_QUIZ" && a.quizId ? prisma.quizAttempt.findFirst({ where: { quizId: a.quizId, userId: actor.id, completedAt: { not: null } }, orderBy: { score: "desc" } }) : null,
  ]);
  const meta = ACTIVITY_TYPE_META[a.type];
  const attachments = (a.attachments as { label: string; url: string }[] | null) ?? [];
  const certificate = await prisma.certificate.findFirst({ where: { activityId: id, userId: actor.id } });
  const regOpen = (["REGISTRATION_OPEN", "LIVE"].includes(a.status) || (a.status === "SCHEDULED" && !!a.registrationOpensAt && a.registrationOpensAt <= new Date())) && (!a.registrationDeadline || a.registrationDeadline > new Date());

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl border border-line">
        <ActivityCover a={a} className="h-40 md:h-56" />
        <div className="bg-surface p-5 md:p-7">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{meta.label}</span>
            <Badge tone={a.status === "LIVE" ? "red" : a.status === "REGISTRATION_OPEN" ? "green" : "default"}>{a.status.replace(/_/g, " ").toLowerCase()}</Badge>
            {a.participation === "TEAM" && <Badge tone="cyan"><Users className="h-3 w-3" />Teams of {a.minTeamSize}–{a.maxTeamSize}</Badge>}
            {a.optional && <Badge>Optional</Badge>}
          </div>
          <h1 className="mt-2 text-3xl md:text-4xl font-bold">{a.title}</h1>
          {a.summary && <p className="mt-2 text-lg text-muted">{a.summary}</p>}
          <dl className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div><dt className="text-muted flex items-center gap-1"><CalendarClock className="h-4 w-4" />Starts</dt><dd className="font-medium">{fmtDate(a.startAt)}</dd></div>
            <div><dt className="text-muted">Ends</dt><dd className="font-medium">{fmtDate(a.endAt)}</dd></div>
            <div><dt className="text-muted">Registration closes</dt><dd className="font-medium">{fmtDate(a.registrationDeadline)}</dd></div>
            <div><dt className="text-muted flex items-center gap-1"><Zap className="h-4 w-4" />Rewards</dt><dd className="font-medium">{a.participationXp} XP to take part{a.winnerXp ? `, +${a.winnerXp} for top ${a.winnersCount}` : ""}</dd></div>
          </dl>
          {a.maxParticipants && <p className="mt-3 text-sm text-muted">{a._count.registrations} of {a.maxParticipants} spots taken{a.waitlistEnabled ? " — waitlist available" : ""}</p>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <ActivityActions
            activity={{ id: a.id, type: a.type, status: a.status, participation: a.participation, registrationRequired: a.registrationRequired, meetingUrl: a.meetingUrl, externalUrl: a.externalUrl, quizId: a.quizId, feedbackEnabled: a.feedbackEnabled, submission: !!meta.submission, gameSlug: a.game?.slug ?? null, gameMode: a.game?.integrationMode ?? null, maxTeamSize: a.maxTeamSize, endAt: a.endAt?.toISOString() ?? null }}
            eligible={elig.ok} reason={elig.reason} regOpen={regOpen}
            registration={reg ? { status: reg.status, attended: !!reg.attendedAt, score: reg.score, rank: reg.rank } : null}
            team={team ? { id: team.id, name: team.name, code: team.joinCode, captain: team.captainId === actor.id, members: team.members.map((m) => m.user.profile?.displayName || m.user.name.split(" ")[0]) } : null}
            submission={submission ? { title: submission.title, text: submission.text, links: (submission.links as { kind: string; url: string }[]) ?? [], status: submission.status, finalScore: submission.finalScore, fileUrl: submission.fileId ? signedFileUrl(submission.fileId) : null, feedback: a.resultsPublishedAt ? submission.evaluations.map((e) => e.feedback).filter(Boolean) as string[] : [] } : null}
            feedback={feedback ? { rating: feedback.rating, comment: feedback.comment } : null}
            liveSessionId={liveSession?.id ?? null}
            bestAttempt={attempt ? { score: attempt.score, max: attempt.maxScore } : null}
            certificateCode={certificate?.code ?? null}
          />
          <Card className="p-5 md:p-6">
            <h2 className="font-display text-lg font-semibold">About</h2>
            <div className="prose-hv mt-2 text-[15px] text-fg/90">{a.description}</div>
            {a.instructions && (<><h3 className="font-display font-semibold mt-6">Instructions</h3><div className="prose-hv mt-2 text-[15px] text-fg/90">{a.instructions}</div></>)}
            {a.rubric && (
              <><h3 className="font-display font-semibold mt-6">How entries are judged</h3>
                <ul className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">{(a.rubric.criteria as { key: string; label: string; weight: number }[]).map((c) => <li key={c.key} className="flex justify-between rounded-lg bg-surface2 px-3 py-2"><span>{c.label}</span><span className="text-muted">{c.weight}%</span></li>)}</ul></>
            )}
            {attachments.length > 0 && (
              <><h3 className="font-display font-semibold mt-6">Attachments</h3>
                <ul className="mt-2 space-y-1.5">{attachments.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-brand-400 hover:underline"><Paperclip className="h-4 w-4" />{x.label}</a></li>)}</ul></>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          {results.length > 0 && (
            <Card>
              <CardHeader title="Results" sub="Top finishers" />
              <Table className="border-0 rounded-none">
                <thead><tr><Th>#</Th><Th>Name</Th><Th className="text-right">Score</Th></tr></thead>
                <tbody>{results.map((r) => <tr key={r.id} className={r.userId === actor.id ? "bg-brand-500/10" : ""}><Td>{r.rank! <= 3 ? <Trophy className={`h-4 w-4 ${r.rank === 1 ? "text-amber-400" : r.rank === 2 ? "text-slate-300" : "text-orange-400"}`} /> : r.rank}</Td><Td>{r.user.profile?.displayName ?? r.user.name.split(" ")[0]}</Td><Td className="text-right tabular-nums">{r.score}</Td></tr>)}</tbody>
              </Table>
            </Card>
          )}
          <Card className="p-5 text-sm text-muted">
            <p className="font-medium text-fg">Good to know</p>
            <p className="mt-1">Participation is optional and recreational. Scores here are separate from any formal assessment and never affect your offer or joining date.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
