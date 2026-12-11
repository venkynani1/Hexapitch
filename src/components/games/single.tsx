"use client";
import * as React from "react";
import { Loader2, RotateCcw, Trophy } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Input } from "../ui";
import { useToast } from "../client";
import { cn, shuffle } from "@/lib/utils";

type StartRes = { token: string; challenge: Record<string, unknown> };
type Result = { score: number; xp?: number; personalBest?: boolean; duplicate?: boolean };

function useGame(slug: string, activityId?: string) {
  const toast = useToast();
  const [start, setStart] = React.useState<StartRes | null>(null);
  const [result, setResult] = React.useState<Result | null>(null);
  const [busy, setBusy] = React.useState(false);
  const begin = async () => {
    setBusy(true); setResult(null);
    try { setStart(await api<StartRes>("POST", `/api/games/${slug}/play`, { activityId })); } catch (e) { toast((e as Error).message, "err"); }
    setBusy(false);
  };
  const finish = async (data: Record<string, unknown>) => {
    if (!start) return;
    setBusy(true);
    try { setResult(await api<Result>("POST", `/api/games/${slug}/result`, { token: start.token, data })); } catch (e) { toast((e as Error).message, "err"); setStart(null); }
    setBusy(false);
  };
  return { start, result, busy, begin, finish, reset: () => { setStart(null); setResult(null); } };
}

function ResultCard({ r, again }: { r: Result; again: () => void }) {
  return (
    <div className="text-center py-6">
      <div className="hex mx-auto grid h-20 w-20 place-items-center bg-gradient-to-br from-brand-500 to-cyan-400"><Trophy className="h-9 w-9 text-white" /></div>
      <p className="mt-4 font-display text-4xl font-bold tabular-nums">{r.score}</p>
      <p className="text-muted">{r.personalBest ? "New personal best!" : "points"}{r.xp ? ` · +${r.xp} XP` : " · daily XP limit reached for this game"}</p>
      <Button className="mt-5" onClick={again}><RotateCcw className="h-4 w-4" />Play again</Button>
    </div>
  );
}

function StartScreen({ title, body, busy, onStart }: { title: string; body: string; busy: boolean; onStart: () => void }) {
  return (
    <div className="text-center py-10">
      <p className="font-display text-2xl font-bold">{title}</p>
      <p className="mt-2 text-muted max-w-md mx-auto">{body}</p>
      <Button size="lg" className="mt-6" disabled={busy} onClick={onStart}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Start</Button>
    </div>
  );
}

// ───────── Memory ─────────
const ICONS = ["⚛️", "🐍", "☕", "🐳", "🔥", "🧠", "🚀", "💾"];
export function MemoryGame({ slug, activityId }: { slug: string; activityId?: string }) {
  const g = useGame(slug, activityId);
  const [cards, setCards] = React.useState<{ id: number; icon: string; open: boolean; done: boolean }[]>([]);
  const [moves, setMoves] = React.useState(0);
  const [sel, setSel] = React.useState<number[]>([]);
  React.useEffect(() => { if (g.start) { setCards(shuffle([...ICONS, ...ICONS]).map((icon, id) => ({ id, icon, open: false, done: false }))); setMoves(0); setSel([]); } }, [g.start]);
  const flip = (i: number) => {
    if (sel.length === 2 || cards[i].open || cards[i].done) return;
    const next = cards.map((c, j) => (j === i ? { ...c, open: true } : c));
    const s = [...sel, i];
    setCards(next); setSel(s);
    if (s.length === 2) {
      const m = moves + 1; setMoves(m);
      setTimeout(() => {
        setCards((cur) => {
          const match = cur[s[0]].icon === cur[s[1]].icon;
          const upd = cur.map((c, j) => (s.includes(j) ? { ...c, open: match, done: match } : c));
          if (upd.every((c) => c.done)) g.finish({ moves: m });
          return upd;
        });
        setSel([]);
      }, 650);
    }
  };
  if (g.result) return <ResultCard r={g.result} again={g.begin} />;
  if (!g.start) return <StartScreen title="Memory Matrix" body="Find all eight pairs. Fewer moves and a faster time give a higher score." busy={g.busy} onStart={g.begin} />;
  return (
    <div>
      <p className="mb-3 text-sm text-muted">Moves: <span className="font-semibold text-fg tabular-nums">{moves}</span></p>
      <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-md mx-auto">
        {cards.map((c, i) => (
          <button key={c.id} onClick={() => flip(i)} aria-label={c.open || c.done ? c.icon : "Hidden card"}
            className={cn("hex aspect-square text-3xl sm:text-4xl grid place-items-center transition-colors", c.done ? "bg-emerald-500/30" : c.open ? "bg-brand-500/40" : "bg-surface2 hover:bg-line")}>
            {(c.open || c.done) ? c.icon : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

// ───────── Reaction ─────────
export function ReactionGame({ slug, activityId }: { slug: string; activityId?: string }) {
  const g = useGame(slug, activityId);
  const [phase, setPhase] = React.useState<"wait" | "ready" | "go" | "early">("wait");
  const [times, setTimes] = React.useState<number[]>([]);
  const t0 = React.useRef(0);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const arm = React.useCallback(() => {
    setPhase("ready");
    timer.current = setTimeout(() => { t0.current = performance.now(); setPhase("go"); }, 1200 + Math.random() * 2500);
  }, []);
  React.useEffect(() => { if (g.start) { setTimes([]); arm(); } return () => clearTimeout(timer.current); }, [g.start, arm]);
  const tap = () => {
    if (phase === "ready") { clearTimeout(timer.current); setPhase("early"); setTimeout(arm, 900); return; }
    if (phase !== "go") return;
    const t = Math.round(performance.now() - t0.current);
    const n = [...times, Math.max(100, t)];
    setTimes(n);
    if (n.length >= 5) { setPhase("wait"); g.finish({ times: n }); } else arm();
  };
  if (g.result) return <ResultCard r={g.result} again={g.begin} />;
  if (!g.start) return <StartScreen title="Reflex Rush" body="Five rounds. Tap the moment the hexagon turns cyan. Tapping early restarts the round." busy={g.busy} onStart={g.begin} />;
  return (
    <div className="text-center">
      <p className="text-sm text-muted mb-3">Round {Math.min(times.length + 1, 5)} of 5{times.length ? ` · last ${times[times.length - 1]} ms` : ""}</p>
      <button onPointerDown={tap} className={cn("hex mx-auto grid h-64 w-64 sm:h-80 sm:w-80 place-items-center font-display text-2xl font-bold select-none touch-manipulation",
        phase === "go" ? "bg-cyan-400 text-navy-950" : phase === "early" ? "bg-rose-600 text-white" : "bg-brand-700 text-white")}>
        {phase === "go" ? "TAP!" : phase === "early" ? "Too early" : "Wait…"}
      </button>
    </div>
  );
}

// ───────── Word scramble ─────────
export function ScrambleGame({ slug, activityId }: { slug: string; activityId?: string }) {
  const g = useGame(slug, activityId);
  const words = (g.start?.challenge.words as string[]) ?? [];
  const [i, setI] = React.useState(0);
  const [answers, setAnswers] = React.useState<string[]>([]);
  const [val, setVal] = React.useState("");
  React.useEffect(() => { setI(0); setAnswers([]); setVal(""); }, [g.start]);
  if (g.result) return <ResultCard r={g.result} again={g.begin} />;
  if (!g.start) return <StartScreen title="Word Warp" body="Unscramble eight tech words. Skip any you're stuck on — speed earns a bonus." busy={g.busy} onStart={g.begin} />;
  const submit = (v: string) => { const n = [...answers, v]; setAnswers(n); setVal(""); if (i + 1 >= words.length) g.finish({ answers: n }); else setI(i + 1); };
  return (
    <div className="max-w-md mx-auto text-center">
      <p className="text-sm text-muted">Word {i + 1} of {words.length}</p>
      <div className="my-6 flex flex-wrap justify-center gap-1.5">{words[i]?.split("").map((ch, k) => <span key={k} className="hex grid h-11 w-11 place-items-center bg-surface2 font-display text-xl font-bold">{ch}</span>)}</div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(val); }}>
        <Input value={val} onChange={(e) => setVal(e.target.value.toUpperCase())} className="h-12 text-lg font-mono tracking-widest uppercase" autoFocus autoCapitalize="characters" autoComplete="off" />
        <Button size="lg">Go</Button>
      </form>
      <button className="mt-3 text-sm text-muted hover:text-fg" onClick={() => submit("")}>Skip</button>
    </div>
  );
}

// ───────── Logic ─────────
export function LogicGame({ slug, activityId }: { slug: string; activityId?: string }) {
  const g = useGame(slug, activityId);
  const puzzles = (g.start?.challenge.puzzles as { seq: number[] }[]) ?? [];
  const [i, setI] = React.useState(0);
  const [answers, setAnswers] = React.useState<number[]>([]);
  const [val, setVal] = React.useState("");
  React.useEffect(() => { setI(0); setAnswers([]); setVal(""); }, [g.start]);
  if (g.result) return <ResultCard r={g.result} again={g.begin} />;
  if (!g.start) return <StartScreen title="Logic Labyrinth" body="Six number sequences. Find the rule and enter the next number." busy={g.busy} onStart={g.begin} />;
  const submit = () => { const n = [...answers, Number(val)]; setAnswers(n); setVal(""); if (i + 1 >= puzzles.length) g.finish({ answers: n }); else setI(i + 1); };
  return (
    <div className="max-w-lg mx-auto text-center">
      <p className="text-sm text-muted">Puzzle {i + 1} of {puzzles.length}</p>
      <div className="my-6 flex flex-wrap items-center justify-center gap-2">
        {puzzles[i]?.seq.map((n, k) => <span key={k} className="rounded-xl bg-surface2 px-3 py-2 font-display text-2xl font-bold tabular-nums">{n}</span>)}
        <span className="rounded-xl border-2 border-dashed border-cyan-400 px-4 py-2 font-display text-2xl text-cyan-400">?</span>
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (val !== "") submit(); }}>
        <Input value={val} onChange={(e) => setVal(e.target.value)} inputMode="numeric" type="number" className="h-12 text-lg" autoFocus />
        <Button size="lg">Next</Button>
      </form>
    </div>
  );
}

export function SingleGame({ slug, kind, activityId }: { slug: string; kind: string; activityId?: string }) {
  const C = kind === "memory" ? MemoryGame : kind === "reaction" ? ReactionGame : kind === "scramble" ? ScrambleGame : LogicGame;
  return <Card className="p-5 md:p-8"><C slug={slug} activityId={activityId} /></Card>;
}
