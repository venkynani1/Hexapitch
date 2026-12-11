import Link from "next/link";
import { Radio, Users } from "lucide-react";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card, CardHeader, StatusBadge, Empty, Badge, buttonClass } from "@/components/ui";
import { fmtDate, relTime } from "@/lib/utils";
import { ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { RefreshOnFocus } from "@/components/client";
import { AutoRefresh } from "./refresh";

export const metadata = { title: "Live control room" };

export default async function Live() {
  const actor = await staffPage("activities.host", "activities.manage");
  const mine = actor.permissions.has("activities.manage") ? {} : { staff: { some: { userId: actor.id, role: "HOST" } } };
  const [live, soon, sessions, rooms] = await Promise.all([
    prisma.activity.findMany({ where: { status: "LIVE", ...mine }, include: { _count: { select: { registrations: { where: { status: "REGISTERED" } } } }, quizSessions: { where: { status: { not: "ENDED" } } } } }),
    prisma.activity.findMany({ where: { status: { in: ["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "SCHEDULED"] }, startAt: { gte: new Date(), lte: new Date(Date.now() + 3 * 86400_000) }, ...mine }, orderBy: { startAt: "asc" }, include: { _count: { select: { registrations: { where: { status: "REGISTERED" } } } } } }),
    prisma.quizSession.findMany({ where: { status: { not: "ENDED" }, ...(actor.permissions.has("activities.manage") ? {} : { OR: [{ hostId: actor.id }, { activity: { staff: { some: { userId: actor.id } } } }] }) }, include: { quiz: true, activity: true, _count: { select: { participants: { where: { removed: false } } } } }, orderBy: { createdAt: "desc" } }),
    prisma.gameSession.findMany({ where: { status: { in: ["OPEN", "RUNNING"] }, createdAt: { gte: new Date(Date.now() - 6 * 3600_000) } }, include: { game: true }, take: 20, orderBy: { createdAt: "desc" } }),
  ]);
  const connected = async (sid: string) => prisma.quizParticipant.count({ where: { sessionId: sid, removed: false, lastSeenAt: { gte: new Date(Date.now() - 15_000) } } });
  const conn = await Promise.all(sessions.map((s) => connected(s.id)));
  return (
    <div className="space-y-6">
      <RefreshOnFocus /><AutoRefresh seconds={10} />
      <PageTitle title="Live control room" sub="Everything running right now. Refreshes every 10 seconds." />
      <Card><CardHeader title="Live quiz sessions" />
        <div className="px-5 pb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s, i) => (
            <div key={s.id} className="rounded-xl border border-line p-4">
              <div className="flex items-center justify-between"><span className="font-mono text-xl tracking-widest">{s.joinCode}</span><StatusBadge status={s.status === "LOBBY" ? "SCHEDULED" : "LIVE"} label={s.status.toLowerCase()} /></div>
              <p className="mt-1 font-medium">{s.quiz.title}</p><p className="text-xs text-muted">{s.activity?.title ?? "Standalone session"} · {s.quiz.mode.toLowerCase()}</p>
              <p className="mt-2 text-sm flex items-center gap-1.5"><Users className="h-4 w-4 text-muted" />{s._count.participants} joined · <span className={conn[i] ? "text-emerald-500" : "text-muted"}>{conn[i]} connected now</span></p>
              <div className="mt-3 flex gap-2"><Link className={buttonClass("primary", "sm")} href={`/admin/live/quiz/${s.id}`}>Host console</Link><Link className={buttonClass("secondary", "sm")} href={`/spectate/${s.id}`} target="_blank">Projector</Link></div>
            </div>
          ))}
          {!sessions.length && <p className="text-sm text-muted">No open quiz sessions. Open a lobby from a live-quiz activity or the Quiz Studio.</p>}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Live activities" />
          {live.length ? <ul className="px-5 pb-5 space-y-3">{live.map((a) => <li key={a.id} className="flex items-center gap-3"><Radio className="h-4 w-4 text-rose-500 animate-pulse" /><Link href={`/admin/activities/${a.id}`} className="flex-1 font-medium hover:text-brand-400">{a.title}</Link><span className="text-sm text-muted">{a._count.registrations} registered</span>{a.quizSessions.length > 0 && <Badge tone="red">quiz open</Badge>}</li>)}</ul> : <Empty title="Nothing live" />}
        </Card>
        <Card><CardHeader title="Starting in the next 3 days" />
          <ul className="px-5 pb-5 space-y-2">{soon.map((a) => <li key={a.id} className="flex justify-between gap-2 text-sm"><Link href={`/admin/activities/${a.id}`} className="hover:text-brand-400 truncate">{a.title} <span className="text-muted">· {ACTIVITY_TYPE_META[a.type].label}</span></Link><span className="text-muted shrink-0">{fmtDate(a.startAt)} · {a._count.registrations} reg.</span></li>)}{!soon.length && <li className="text-sm text-muted">Nothing scheduled.</li>}</ul>
        </Card>
      </div>
      <Card><CardHeader title="Candidate game rooms" sub="Multiplayer built-in rooms created in the last 6 hours" />
        <ul className="px-5 pb-5 grid gap-2 md:grid-cols-3 text-sm">{rooms.map((r) => <li key={r.id} className="rounded-lg bg-surface2 px-3 py-2 flex justify-between"><span>{r.game.name} <span className="font-mono text-muted">{r.code}</span></span><span className="text-muted">{r.status.toLowerCase()} · {relTime(r.createdAt)}</span></li>)}{!rooms.length && <li className="text-muted">No active rooms.</li>}</ul>
      </Card>
    </div>
  );
}
