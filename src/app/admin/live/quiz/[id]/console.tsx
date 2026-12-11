"use client";
import * as React from "react";
import Link from "next/link";
import { ExternalLink, Pause, Play, SkipForward, Eye, Trophy, Square, UserX, Timer } from "lucide-react";
import { api } from "@/lib/client";
import { usePoll, useCountdown, useToast } from "@/components/client";
import { Button, Card, CardHeader, Badge, Progress, buttonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

type S = {
  title: string; mode: string; joinCode: string; status: string; index: number; total: number; serverNow: number; endsAt: number | null; remainingMs: number | null;
  question: { prompt: string; type: string; options?: { i: number; text: string }[]; timeLimit: number } | null; correctAnswer: unknown; distribution: number[] | null;
  answeredCount: number; playerCount: number; aliveCount: number;
  participants: { id: string; nickname: string; score: number; team: string | null; alive: boolean; lastSeenAt: string }[];
  leaderboard: { rank: number; nickname: string; score: number }[] | null; teams: { team: string; average: number }[] | null;
};

export function HostConsole({ sessionId }: { sessionId: string }) {
  const { data: s, error, refresh } = usePoll<S>(`/api/quiz/sessions/${sessionId}/state?view=host`, 1000);
  const left = useCountdown(s?.endsAt, s?.serverNow);
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try { await api("POST", `/api/admin/quiz-sessions/${sessionId}/action`, { action, ...extra }); await refresh(); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  if (error) return <Card className="p-6">{error}</Card>;
  if (!s) return <p className="text-muted">Loading…</p>;
  const now = Date.now();
  const connected = s.participants.filter((p) => now - new Date(p.lastSeenAt).getTime() < 15000).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><Link href="/admin/live" className="text-sm text-muted">Live control room</Link><h1 className="text-2xl font-bold">{s.title}</h1><p className="text-sm text-muted">{s.mode.toLowerCase()} mode · {s.status.toLowerCase()} · question {Math.max(0, s.index + 1)}/{s.total}</p></div>
        <div className="flex items-center gap-3"><div className="rounded-xl border border-line px-4 py-2 text-center"><p className="text-xs text-muted">Join code</p><p className="font-mono text-2xl tracking-[0.3em]">{s.joinCode}</p></div><Link href={`/spectate/${sessionId}`} target="_blank" className={buttonClass("secondary")}><ExternalLink className="h-4 w-4" />Projector screen</Link></div>
      </div>
      <Card className="p-4 flex flex-wrap gap-2">
        {s.status === "LOBBY" && <Button size="lg" disabled={busy || !s.playerCount} onClick={() => act("start")}><Play className="h-5 w-5" />Start quiz</Button>}
        {s.status === "QUESTION" && <><Button disabled={busy} onClick={() => act("reveal")}><Eye className="h-4 w-4" />Reveal answer</Button><Button variant="secondary" disabled={busy} onClick={() => act("extend", { seconds: 10 })}><Timer className="h-4 w-4" />+10 s</Button></>}
        {s.status === "REVEAL" && <Button variant="secondary" disabled={busy} onClick={() => act("leaderboard")}><Trophy className="h-4 w-4" />Show leaderboard</Button>}
        {["REVEAL", "LEADERBOARD"].includes(s.status) && <Button disabled={busy} onClick={() => act("next")}><SkipForward className="h-4 w-4" />{s.index + 1 >= s.total ? "Finish & podium" : "Next question"}</Button>}
        {["QUESTION", "REVEAL", "LEADERBOARD"].includes(s.status) && <Button variant="secondary" disabled={busy} onClick={() => act("pause")}><Pause className="h-4 w-4" />Pause</Button>}
        {s.status === "PAUSED" && <Button disabled={busy} onClick={() => act("resume")}><Play className="h-4 w-4" />Resume</Button>}
        {s.status !== "ENDED" && <Button variant="danger" className="ml-auto" disabled={busy} onClick={() => confirm("End the quiz now and issue rewards?") && act("end")}><Square className="h-4 w-4" />End quiz</Button>}
        {s.status === "ENDED" && <Badge tone="green" className="text-sm px-3 py-1">Quiz ended — rewards issued</Badge>}
      </Card>
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2 p-5">
          {s.question ? (
            <>
              <div className="flex justify-between text-sm text-muted"><span>Question {s.index + 1}</span>{s.status === "QUESTION" && left != null && <span className="font-display text-2xl text-cyan-500 tabular-nums">{Math.ceil(left / 1000)}s</span>}{s.status === "PAUSED" && s.remainingMs != null && <span>Paused with {Math.ceil(s.remainingMs / 1000)}s left</span>}</div>
              <p className="mt-2 font-display text-xl font-semibold">{s.question.prompt}</p>
              <p className="mt-3 text-sm">{s.answeredCount} of {s.aliveCount} answered</p><Progress className="mt-1" value={s.aliveCount ? s.answeredCount / s.aliveCount : 0} />
              {s.question.options && (
                <ul className="mt-4 space-y-2">{s.question.options.map((o) => {
                  const correct = Array.isArray(s.correctAnswer) && (s.correctAnswer as number[]).includes(o.i);
                  const n = s.distribution?.[o.i] ?? 0;
                  return <li key={o.i} className={cn("relative overflow-hidden rounded-lg border px-3 py-2 text-sm", correct ? "border-emerald-500" : "border-line")}><span className="absolute inset-y-0 left-0 bg-brand-500/15" style={{ width: `${s.distribution && s.answeredCount ? (n / s.answeredCount) * 100 : 0}%` }} /><span className="relative flex justify-between"><span>{o.text}{correct && " ✓"}</span>{s.distribution && <span className="tabular-nums">{n}</span>}</span></li>;
                })}</ul>
              )}
            </>
          ) : <p className="text-muted">{s.status === "LOBBY" ? `Waiting in the lobby — ${s.playerCount} joined. Share code ${s.joinCode}.` : "Quiz finished."}</p>}
          {s.teams && <div className="mt-5"><p className="font-medium mb-2">Team standings</p><ol className="grid gap-1.5 sm:grid-cols-2">{s.teams.map((t, i) => <li key={t.team} className="flex justify-between rounded-lg bg-surface2 px-3 py-1.5 text-sm"><span>{i + 1}. {t.team}</span><span className="tabular-nums">{t.average}</span></li>)}</ol></div>}
        </Card>
        <Card>
          <CardHeader title={`Players (${s.playerCount})`} sub={`${connected} connected in the last 15 s`} />
          <ul className="px-3 pb-3 max-h-[520px] overflow-y-auto">
            {s.participants.map((p, i) => (
              <li key={p.id} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm", !p.alive && "opacity-50")}>
                <span className="w-6 text-muted">{i + 1}</span><span className={cn("h-2 w-2 rounded-full", now - new Date(p.lastSeenAt).getTime() < 15000 ? "bg-emerald-500" : "bg-line")} aria-hidden />
                <span className="flex-1 truncate">{p.nickname}{p.team && <span className="text-xs text-muted"> · {p.team}</span>}</span><span className="tabular-nums font-semibold">{p.score}</span>
                <button title="Remove from session" aria-label={`Remove ${p.nickname}`} className="rounded p-1 text-muted hover:text-rose-500" onClick={async () => { if (!confirm(`Remove ${p.nickname}?`)) return; try { await api("POST", `/api/admin/quiz-sessions/${sessionId}/remove`, { participantId: p.id }); refresh(); } catch (e) { toast((e as Error).message, "err"); } }}><UserX className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
