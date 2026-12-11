"use client";
import * as React from "react";
import confetti from "canvas-confetti";
import { Trophy } from "lucide-react";
import { usePoll, useCountdown } from "@/components/client";
import { cn } from "@/lib/utils";

type S = {
  title: string; mode: string; joinCode: string; status: string; index: number; total: number; serverNow: number; endsAt: number | null; multiplier: number;
  question: { prompt: string; code?: string | null; mediaUrl?: string | null; type: string; options?: { i: number; text: string }[]; timeLimit: number } | null;
  correctAnswer: unknown; explanation: string | null; distribution: number[] | null; answeredCount: number; playerCount: number;
  participants: { nickname: string }[]; leaderboard: { rank: number; nickname: string; score: number }[] | null; teams: { team: string; average: number }[] | null;
};
const TILE = ["bg-rose-600", "bg-blue-600", "bg-amber-500", "bg-emerald-600", "bg-violet-600", "bg-cyan-600"];
const SHAPE = ["▲", "◆", "●", "■", "⬢", "★"];

/** Projector-friendly screen: big type, high contrast, no controls. */
export function Spectator({ sessionId }: { sessionId: string }) {
  const { data: s } = usePoll<S>(`/api/quiz/sessions/${sessionId}/state?view=spectator`, 1000);
  const left = useCountdown(s?.endsAt, s?.serverNow);
  const fired = React.useRef(false);
  React.useEffect(() => { if (s?.status === "ENDED" && !fired.current) { fired.current = true; confetti({ particleCount: 250, spread: 120, origin: { y: 0.4 } }); } }, [s?.status]);
  if (!s) return <div className="grid h-screen place-items-center bg-navy-950 text-white text-3xl">Connecting…</div>;
  const origin = typeof window !== "undefined" ? window.location.host : "";
  return (
    <div className="dark min-h-screen bg-gradient-to-br from-navy-950 via-[#1a0f4a] to-navy-900 text-white p-8 lg:p-14 flex flex-col">
      <header className="flex items-center justify-between">
        <p className="font-display text-2xl text-white/70">{s.title}</p>
        <div className="rounded-2xl bg-white/10 px-6 py-3 text-center"><p className="text-sm text-white/60">Join at {origin}/app/live</p><p className="font-mono text-5xl font-bold tracking-[0.3em]">{s.joinCode}</p></div>
      </header>
      <main className="flex-1 flex flex-col justify-center py-8">
        {s.status === "LOBBY" && (
          <div className="text-center">
            <p className="font-display text-7xl font-bold">{s.playerCount} players ready</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3 max-w-5xl mx-auto">{s.participants.slice(-60).map((p, i) => <span key={i} className="rounded-full bg-white/10 px-4 py-2 text-xl">{p.nickname}</span>)}</div>
          </div>
        )}
        {s.question && ["QUESTION", "REVEAL", "PAUSED"].includes(s.status) && (
          <div>
            <div className="flex items-center justify-between text-2xl text-white/70"><span>Question {s.index + 1} / {s.total}{s.multiplier > 1 && <span className="ml-4 rounded-full bg-amber-400 px-4 py-1 text-navy-950 font-bold">×{s.multiplier}</span>}</span>
              {s.status === "QUESTION" && left != null && <span className={cn("font-display text-7xl font-bold tabular-nums", left < 5000 ? "text-rose-400" : "text-cyan-300")}>{Math.ceil(left / 1000)}</span>}
              {s.status === "PAUSED" && <span className="text-4xl">Paused</span>}</div>
            <p className="mt-6 font-display text-5xl lg:text-6xl font-bold leading-tight">{s.question.prompt}</p>
            {s.question.code && <pre className="mt-6 rounded-2xl bg-black/40 p-6 text-3xl font-mono text-cyan-100">{s.question.code}</pre>}
            {s.question.options && (
              <div className="mt-10 grid grid-cols-2 gap-5">{s.question.options.map((o, k) => {
                const right = Array.isArray(s.correctAnswer) && (s.correctAnswer as number[]).includes(o.i);
                return <div key={o.i} className={cn("flex items-center gap-5 rounded-3xl px-8 py-7 text-3xl font-semibold", TILE[k % 6], s.correctAnswer != null && !right && "opacity-30", right && "ring-8 ring-white")}><span className="opacity-80">{SHAPE[k % 6]}</span><span className="flex-1">{o.text}</span>{s.distribution && <span className="tabular-nums">{s.distribution[o.i]}</span>}</div>;
              })}</div>
            )}
            <p className="mt-8 text-2xl text-white/70">{s.answeredCount} / {s.playerCount} answered</p>
            {s.status === "REVEAL" && s.explanation && <p className="mt-4 text-2xl text-white/80">{s.explanation}</p>}
          </div>
        )}
        {(s.status === "LEADERBOARD" || s.status === "ENDED") && s.leaderboard && (
          <div className="mx-auto w-full max-w-4xl">
            <p className="text-center font-display text-6xl font-bold mb-10">{s.status === "ENDED" ? "Champions" : "Leaderboard"}</p>
            {s.status === "ENDED" ? (
              <div className="flex items-end justify-center gap-8">
                {[1, 0, 2].map((i) => s.leaderboard![i] && (
                  <div key={i} className="flex w-56 flex-col items-center gap-3">
                    <Trophy className={cn("h-12 w-12", i === 0 ? "text-amber-400" : i === 1 ? "text-slate-300" : "text-orange-400")} />
                    <p className="text-3xl font-bold text-center">{s.leaderboard![i].nickname}</p><p className="text-2xl text-white/70 tabular-nums">{s.leaderboard![i].score}</p>
                    <div className={cn("w-full rounded-t-3xl bg-gradient-to-t from-violet-800 to-violet-500 grid place-items-center font-display text-6xl font-bold", i === 0 ? "h-64" : i === 1 ? "h-48" : "h-36")}>{i + 1}</div>
                  </div>
                ))}
              </div>
            ) : (
              <ol className="space-y-3">{s.leaderboard.slice(0, 8).map((r) => <li key={r.rank} className="flex items-center gap-6 rounded-2xl bg-white/10 px-8 py-4 text-3xl"><span className="w-12 font-display font-bold">{r.rank}</span><span className="flex-1">{r.nickname}</span><span className="tabular-nums font-bold">{r.score}</span></li>)}</ol>
            )}
            {s.teams && <div className="mt-10 grid grid-cols-2 gap-4">{s.teams.map((t, i) => <div key={t.team} className="flex justify-between rounded-2xl bg-white/10 px-6 py-3 text-2xl"><span>{i + 1}. {t.team}</span><span>{t.average}</span></div>)}</div>}
          </div>
        )}
      </main>
    </div>
  );
}
