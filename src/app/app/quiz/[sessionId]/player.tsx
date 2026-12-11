"use client";
import * as React from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { Heart, Loader2, Trophy, WifiOff, Zap } from "lucide-react";
import { api } from "@/lib/client";
import { usePoll, useCountdown, useToast } from "@/components/client";
import { AnswerInput, QuestionPrompt, type PublicQ } from "@/components/quiz/answer-input";
import { Card, Progress, buttonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

type State = {
  title: string; mode: string; status: string; index: number; total: number; serverNow: number; endsAt: number | null; multiplier: number;
  question: PublicQ | null; correctAnswer: unknown; explanation: string | null; answeredCount: number; playerCount: number;
  leaderboard: { rank: number; nickname: string; score: number; team: string | null; alive: boolean }[] | null;
  teams: { team: string; average: number; members: number }[] | null;
  me: { nickname: string; score: number; rank?: number; lives: number; streak: number; team: string | null; answered: boolean; lastCorrect: boolean | null; lastPoints: number | null } | null;
};

export function QuizPlayer({ sessionId }: { sessionId: string }) {
  const { data: s, error, offline } = usePoll<State>(`/api/quiz/sessions/${sessionId}/state`, 1000);
  const remaining = useCountdown(s?.endsAt, s?.serverNow);
  const toast = useToast();
  const [sending, setSending] = React.useState(false);
  const [localAnswered, setLocalAnswered] = React.useState<string | null>(null);
  const celebrated = React.useRef(false);

  React.useEffect(() => {
    if (s?.status === "ENDED" && s.me?.rank && s.me.rank <= 3 && !celebrated.current) {
      celebrated.current = true;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) confetti({ particleCount: 160, spread: 90, origin: { y: 0.5 } });
    }
  }, [s?.status, s?.me?.rank]);

  if (error) return <Card className="p-8 text-center"><p className="font-semibold">{error}</p><Link href="/app/live" className={buttonClass("secondary") + " mt-4"}>Back to Live Events</Link></Card>;
  if (!s) return <div className="grid place-items-center py-24"><Loader2 className="h-8 w-8 animate-spin text-brand-400" /></div>;

  const answered = s.me?.answered || (s.question && localAnswered === s.question.id);
  const eliminated = s.me && s.me.lives <= 0;
  const submit = async (answer: unknown) => {
    if (!s.question || sending) return;
    setSending(true);
    try { await api("POST", `/api/quiz/sessions/${sessionId}/answer`, { questionId: s.question.id, answer }); setLocalAnswered(s.question.id); }
    catch (e) { toast((e as Error).message, "err"); }
    finally { setSending(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {offline && <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 px-4 py-2 text-sm text-amber-300"><WifiOff className="h-4 w-4" />Reconnecting… your answers are safe on the server.</div>}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-sm text-muted truncate">{s.title}</p><p className="font-display font-semibold">{s.me?.nickname}{s.me?.team && <span className="text-muted font-normal"> · {s.me.team}</span>}</p></div>
        <div className="flex items-center gap-3 shrink-0">
          {s.mode === "SURVIVAL" && s.me && <span className="flex gap-0.5" aria-label={`${s.me.lives} lives`}>{Array.from({ length: 3 }, (_, i) => <Heart key={i} className={cn("h-5 w-5", i < s.me!.lives ? "fill-rose-500 text-rose-500" : "text-muted")} />)}</span>}
          {s.me && s.me.streak >= 2 && <span className="text-sm text-amber-400">🔥 {s.me.streak}</span>}
          <span className="rounded-full bg-surface2 px-3 py-1 font-display font-semibold tabular-nums">{s.me?.score ?? 0}</span>
        </div>
      </div>

      {s.status === "LOBBY" && (
        <Card className="p-10 text-center">
          <div className="hex mx-auto grid h-20 w-20 place-items-center bg-gradient-to-br from-brand-500 to-cyan-400 animate-pulse"><Zap className="h-9 w-9 text-white" /></div>
          <p className="mt-5 font-display text-2xl font-bold">You're in!</p>
          <p className="mt-1 text-muted">{s.playerCount} players ready. Waiting for the host to start…</p>
        </Card>
      )}

      {s.status === "PAUSED" && <Card className="p-10 text-center"><p className="font-display text-2xl font-bold">Paused</p><p className="text-muted mt-1">The host will resume shortly.</p></Card>}

      {s.question && (s.status === "QUESTION" || s.status === "REVEAL" || s.status === "LEADERBOARD") && (
        <Card className="p-5 md:p-6 space-y-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">Question {s.index + 1} of {s.total}{s.question.topic ? ` · ${s.question.topic}` : ""}</span>
            {s.multiplier > 1 && <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-bold text-amber-300">×{s.multiplier} points</span>}
            {s.status === "QUESTION" && remaining != null && <span className={cn("font-display text-2xl font-bold tabular-nums", remaining < 5000 ? "text-rose-400" : "text-cyan-400")} aria-live="off">{Math.ceil(remaining / 1000)}</span>}
          </div>
          {s.status === "QUESTION" && remaining != null && <Progress value={remaining / (s.question.timeLimit * 1000 * (s.mode === "SPEED" ? 0.6 : 1))} />}
          <QuestionPrompt q={s.question} />
          {eliminated && s.status === "QUESTION" ? (
            <p className="rounded-xl bg-surface2 p-4 text-center text-muted">You're out of this round — keep watching to see who wins!</p>
          ) : s.status === "QUESTION" && answered ? (
            <div className="rounded-2xl bg-surface2 p-6 text-center"><p className="font-display text-xl font-semibold">Answer locked in</p><p className="text-sm text-muted mt-1">{s.answeredCount}/{s.playerCount} have answered</p></div>
          ) : (
            <AnswerInput q={s.question} disabled={s.status !== "QUESTION" || sending} onSubmit={submit} correct={s.status !== "QUESTION" ? s.correctAnswer : undefined} />
          )}
          {s.status !== "QUESTION" && s.me && (
            <div className={cn("rounded-2xl p-4 text-center font-display text-xl font-semibold", s.me.lastCorrect ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300")}>
              {s.me.lastCorrect ? `Correct! +${s.me.lastPoints}` : s.question.type === "OPEN" ? "Answer recorded" : "Not this time"}
              {s.me.rank && <p className="text-sm font-sans font-normal text-muted mt-1">You're #{s.me.rank}</p>}
            </div>
          )}
          {s.explanation && s.status !== "QUESTION" && <p className="text-sm text-muted border-l-2 border-brand-500 pl-3">{s.explanation}</p>}
        </Card>
      )}

      {(s.status === "LEADERBOARD" || s.status === "ENDED") && s.leaderboard && (
        <Card className="p-5">
          <p className="font-display text-xl font-bold mb-3">{s.status === "ENDED" ? "Final standings" : "Leaderboard"}</p>
          {s.status === "ENDED" && <Podium rows={s.leaderboard.slice(0, 3)} />}
          {s.teams && <div className="mb-4 grid gap-2 sm:grid-cols-2">{s.teams.map((t, i) => <div key={t.team} className="flex justify-between rounded-xl bg-surface2 px-3 py-2"><span>{i + 1}. {t.team}</span><span className="tabular-nums text-muted">{t.average} avg</span></div>)}</div>}
          <ol className="space-y-1.5">
            {s.leaderboard.map((r) => (
              <li key={r.rank + r.nickname} className={cn("flex items-center gap-3 rounded-xl px-3 py-2", r.nickname === s.me?.nickname ? "bg-brand-500/15" : "bg-surface2/50", !r.alive && "opacity-50")}>
                <span className="w-6 font-display font-bold">{r.rank}</span><span className="flex-1 truncate">{r.nickname}</span><span className="tabular-nums font-semibold">{r.score}</span>
              </li>
            ))}
          </ol>
          {s.status === "ENDED" && <div className="mt-5 flex gap-2"><Link className={buttonClass("primary")} href="/app">Back home</Link><Link className={buttonClass("secondary")} href="/app/leaderboards">Leaderboards</Link></div>}
        </Card>
      )}
    </div>
  );
}

function Podium({ rows }: { rows: { rank: number; nickname: string; score: number }[] }) {
  const order = [rows[1], rows[0], rows[2]].filter(Boolean);
  const h = { 1: "h-32", 2: "h-24", 3: "h-16" } as Record<number, string>;
  return (
    <div className="mb-6 flex items-end justify-center gap-3">
      {order.map((r) => (
        <div key={r.rank} className="flex w-24 flex-col items-center gap-2">
          <Trophy className={cn("h-6 w-6", r.rank === 1 ? "text-amber-400" : r.rank === 2 ? "text-slate-300" : "text-orange-400")} />
          <p className="text-sm font-semibold truncate max-w-full">{r.nickname}</p>
          <div className={cn("w-full rounded-t-xl bg-gradient-to-t from-brand-700 to-brand-500 grid place-items-center font-display text-2xl font-bold text-white", h[r.rank])}>{r.rank}</div>
        </div>
      ))}
    </div>
  );
}
