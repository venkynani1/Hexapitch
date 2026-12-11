"use client";
import * as React from "react";
import Link from "next/link";
import { Copy, Crown, Loader2, Users } from "lucide-react";
import { api } from "@/lib/client";
import { usePoll, useCountdown, useToast } from "../client";
import { Button, Card, Input, Progress, buttonClass } from "../ui";
import { cn } from "@/lib/utils";

type Player = { id: string; name: string; score?: number; me: boolean };
type TriviaS = { kind: "trivia"; code: string; isHost: boolean; joined: boolean; phase: string; serverNow: number; round: number; total: number; roundEndsAt?: number; question: { prompt: string; options: string[]; answer?: number } | null; myAnswer: number | null; answered: number; players: Player[]; game: { name: string } };
type CipherS = { kind: "codebreaker"; code: string; isHost: boolean; joined: boolean; phase: string; maxGuesses: number; guesses: { name: string; guess: string; bulls: number; cows: number }[]; players: Player[]; secret?: string; game: { name: string } };

export function Room({ code }: { code: string }) {
  const { data, error, refresh } = usePoll<TriviaS | CipherS>(`/api/games/rooms/${code}`, 1000);
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const act = async (action: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    try { const r = await api<{ bulls?: number; cows?: number }>("POST", `/api/games/rooms/${code}`, { action, ...payload }); await refresh(); return r; }
    catch (e) { toast((e as Error).message, "err"); }
    finally { setBusy(false); }
  };
  if (error) return <Card className="p-8 text-center"><p>{error}</p><Link href="/app/play" className={buttonClass("secondary") + " mt-4"}>Back to the Arena</Link></Card>;
  if (!data) return <div className="grid place-items-center py-24"><Loader2 className="h-8 w-8 animate-spin text-brand-400" /></div>;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div><p className="text-sm text-muted">{data.game.name} room</p>
        <button className="inline-flex items-center gap-2 font-mono text-2xl tracking-[0.3em]" onClick={() => { navigator.clipboard?.writeText(data.code); toast("Room code copied"); }}>{data.code}<Copy className="h-4 w-4 text-muted" /></button></div>
      <div className="flex -space-x-1">{data.players.slice(0, 8).map((p) => <span key={p.id} title={p.name} className={cn("hex grid h-8 w-8 place-items-center text-xs font-bold text-white", p.me ? "bg-cyan-500" : "bg-brand-600")}>{p.name[0]}</span>)}{data.players.length > 8 && <span className="ml-2 text-sm text-muted">+{data.players.length - 8}</span>}</div>
    </div>
  );

  if (!data.joined) return <Card className="p-8 text-center">{header}<Button size="lg" disabled={busy || data.phase !== "LOBBY"} onClick={() => act("join")}>{data.phase === "LOBBY" ? "Join room" : "Game already started"}</Button></Card>;

  if (data.phase === "LOBBY") return (
    <Card className="p-6">{header}
      <p className="flex items-center gap-2 text-muted"><Users className="h-4 w-4" />{data.players.length} in the room. Share the code with your batch.</p>
      <ul className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">{data.players.map((p) => <li key={p.id} className="rounded-xl bg-surface2 px-3 py-2 text-sm">{p.name}{p.me && " (you)"}</li>)}</ul>
      {data.isHost ? <Button size="lg" className="mt-6" disabled={busy} onClick={() => act("start")}>Start game</Button> : <p className="mt-6 text-sm text-muted">Waiting for the room creator to start…</p>}
    </Card>
  );
  return data.kind === "trivia" ? <TriviaView s={data} header={header} busy={busy} act={act} /> : <CipherView s={data} header={header} busy={busy} act={act} />;
}

function TriviaView({ s, header, busy, act }: { s: TriviaS; header: React.ReactNode; busy: boolean; act: (a: string, p?: Record<string, unknown>) => Promise<unknown> }) {
  const left = useCountdown(s.phase === "ROUND" ? s.roundEndsAt : null, s.serverNow);
  const TILE = ["bg-rose-600", "bg-blue-600", "bg-amber-500", "bg-emerald-600"];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">{header}
        {s.phase === "ENDED" ? (
          <div className="text-center py-8"><Crown className="mx-auto h-10 w-10 text-amber-400" /><p className="mt-3 font-display text-3xl font-bold">{s.players[0]?.name} wins!</p><p className="text-muted">Results saved — XP added to everyone who played.</p><Link className={buttonClass("primary") + " mt-5"} href="/app/play">Back to the Arena</Link></div>
        ) : s.question && (
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-muted"><span>Round {s.round + 1}/{s.total}</span>{left != null && <span className="font-display text-xl text-cyan-400 tabular-nums">{Math.ceil(left / 1000)}</span>}</div>
            {left != null && <Progress value={left / 15000} />}
            <p className="font-display text-xl font-semibold">{s.question.prompt}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {s.question.options.map((o, i) => (
                <button key={i} disabled={busy || s.myAnswer != null || s.phase !== "ROUND"} onClick={() => act("answer", { choice: i })}
                  className={cn("min-h-[56px] rounded-2xl px-4 py-3 text-left font-semibold text-white", TILE[i % 4], s.myAnswer === i && "ring-4 ring-white", s.question!.answer != null && s.question!.answer !== i && "opacity-35")}>{o}</button>
              ))}
            </div>
            <p className="text-sm text-muted">{s.phase === "RESULT" ? "Next round coming up…" : s.myAnswer != null ? `Locked in · ${s.answered}/${s.players.length} answered` : ""}</p>
          </div>
        )}
      </Card>
      <Card className="p-5"><p className="font-display font-semibold mb-3">Scores</p><ol className="space-y-1.5">{s.players.map((p, i) => <li key={p.id} className={cn("flex justify-between rounded-lg px-3 py-1.5 text-sm", p.me ? "bg-brand-500/15" : "bg-surface2/50")}><span>{i + 1}. {p.name}</span><span className="tabular-nums font-semibold">{p.score}</span></li>)}</ol></Card>
    </div>
  );
}

function CipherView({ s, header, busy, act }: { s: CipherS; header: React.ReactNode; busy: boolean; act: (a: string, p?: Record<string, unknown>) => Promise<unknown> }) {
  const [g, setG] = React.useState("");
  const done = s.phase === "SOLVED" || s.phase === "FAILED";
  return (
    <Card className="p-5 md:p-6 max-w-2xl mx-auto">{header}
      <p className="text-sm text-muted">Crack the 4-digit code (digits 1–9, no repeats). <strong className="text-fg">Bulls</strong> = right digit, right place. <strong className="text-fg">Cows</strong> = right digit, wrong place. {s.maxGuesses - s.guesses.length} guesses left for the squad.</p>
      {done ? (
        <div className={cn("mt-5 rounded-2xl p-5 text-center", s.phase === "SOLVED" ? "bg-emerald-500/15" : "bg-rose-500/15")}>
          <p className="font-display text-2xl font-bold">{s.phase === "SOLVED" ? "Code cracked!" : "Out of guesses"}</p>
          <p className="mt-1 font-mono text-3xl tracking-[0.4em]">{s.secret}</p>
          <Link className={buttonClass("primary") + " mt-4"} href="/app/play">Back to the Arena</Link>
        </div>
      ) : (
        <form className="mt-5 flex gap-2" onSubmit={async (e) => { e.preventDefault(); await act("guess", { guess: g }); setG(""); }}>
          <Input value={g} onChange={(e) => setG(e.target.value.replace(/[^1-9]/g, "").slice(0, 4))} inputMode="numeric" className="h-12 font-mono text-2xl tracking-[0.4em]" placeholder="1234" />
          <Button size="lg" disabled={busy || g.length !== 4}>Guess</Button>
        </form>
      )}
      <ol className="mt-5 space-y-1.5">
        {[...s.guesses].reverse().map((x, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl bg-surface2 px-3 py-2">
            <span className="font-mono text-lg tracking-[0.3em]">{x.guess}</span>
            <span className="flex gap-1">{Array.from({ length: x.bulls }, (_, k) => <span key={`b${k}`} className="hex h-4 w-4 bg-emerald-500" />)}{Array.from({ length: x.cows }, (_, k) => <span key={`c${k}`} className="hex h-4 w-4 bg-amber-400" />)}</span>
            <span className="text-xs text-muted ml-auto">{x.bulls}B {x.cows}C · {x.name}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
