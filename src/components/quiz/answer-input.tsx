"use client";
import * as React from "react";
import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, Input } from "../ui";

export type PublicQ = {
  id: string; type: string; prompt: string; code?: string | null; mediaUrl?: string | null; points: number; timeLimit: number; topic?: string | null;
  options?: { i: number; text: string }[]; left?: string[]; right?: { i: number; text: string }[];
};

const TILE = ["bg-rose-600", "bg-blue-600", "bg-amber-500", "bg-emerald-600", "bg-brand-600", "bg-cyan-600"];
const SHAPE = ["▲", "◆", "●", "■", "⬢", "★"];

export function QuestionPrompt({ q }: { q: PublicQ }) {
  return (
    <div className="space-y-3">
      <p className="font-display text-xl md:text-2xl font-semibold leading-snug">{q.prompt}</p>
      {q.code && <pre className="rounded-xl bg-navy-950 text-cyan-100 p-4 text-sm overflow-x-auto font-mono">{q.code}</pre>}
      {q.mediaUrl && q.type === "AUDIO" && <audio controls src={q.mediaUrl} className="w-full" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {q.mediaUrl && q.type !== "AUDIO" && <img src={q.mediaUrl} alt="" className="max-h-64 rounded-xl" />}
    </div>
  );
}

/** Renders the answer control for every supported question type. Calls onSubmit once. */
export function AnswerInput({ q, disabled, onSubmit, correct }: { q: PublicQ; disabled?: boolean; onSubmit: (answer: unknown) => void; correct?: unknown }) {
  const [multi, setMulti] = React.useState<number[]>([]);
  const [text, setText] = React.useState("");
  const [order, setOrder] = React.useState<number[]>(() => (q.options ?? []).map((o) => o.i));
  const [match, setMatch] = React.useState<(number | null)[]>(() => (q.left ?? []).map(() => null));
  React.useEffect(() => { setMulti([]); setText(""); setOrder((q.options ?? []).map((o) => o.i)); setMatch((q.left ?? []).map(() => null)); }, [q.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const correctSet = Array.isArray(correct) ? (correct as number[]) : null;

  if (["SINGLE", "TRUE_FALSE", "IMAGE", "AUDIO", "CODE_OUTPUT"].includes(q.type)) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {q.options!.map((o, k) => {
          const isRight = correctSet?.includes(o.i);
          return (
            <button key={o.i} disabled={disabled} onClick={() => onSubmit([o.i])}
              className={cn("flex min-h-[64px] items-center gap-3 rounded-2xl px-4 py-3 text-left text-white font-semibold text-base transition-transform active:scale-[.98] disabled:cursor-default", TILE[k % 6],
                correctSet && !isRight && "opacity-35", isRight && "ring-4 ring-white")}>
              <span className="text-lg opacity-80" aria-hidden>{SHAPE[k % 6]}</span><span>{o.text}</span>{isRight && <Check className="ml-auto h-6 w-6" />}
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "MULTIPLE") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">Select all that apply</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {q.options!.map((o, k) => {
            const on = multi.includes(o.i);
            const isRight = correctSet?.includes(o.i);
            return (
              <button key={o.i} disabled={disabled} aria-pressed={on} onClick={() => setMulti(on ? multi.filter((x) => x !== o.i) : [...multi, o.i])}
                className={cn("flex min-h-[60px] items-center gap-3 rounded-2xl px-4 py-3 text-left text-white font-semibold", TILE[k % 6], !on && !correctSet && "opacity-60", correctSet && !isRight && "opacity-35", isRight && "ring-4 ring-white")}>
                <span className={cn("grid h-6 w-6 place-items-center rounded-md border-2 border-white", on && "bg-white text-navy-950")}>{on && <Check className="h-4 w-4" />}</span>{o.text}
              </button>
            );
          })}
        </div>
        {!disabled && <Button size="lg" className="w-full" disabled={!multi.length} onClick={() => onSubmit(multi)}>Lock in answer</Button>}
      </div>
    );
  }
  if (q.type === "FILL_BLANK" || q.type === "NUMERIC" || q.type === "OPEN") {
    return (
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSubmit(q.type === "NUMERIC" ? Number(text) : text); }}>
        <Input className="h-12 text-lg" inputMode={q.type === "NUMERIC" ? "decimal" : "text"} type={q.type === "NUMERIC" ? "number" : "text"} step="any" value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} placeholder={q.type === "OPEN" ? "Your answer" : "Type your answer"} autoFocus />
        <Button size="lg" disabled={disabled || !text.trim()}>Submit</Button>
      </form>
    );
  }
  if (q.type === "ORDER") {
    const label = (i: number) => q.options!.find((o) => o.i === i)?.text;
    const move = (idx: number, d: number) => { const n = [...order]; [n[idx], n[idx + d]] = [n[idx + d], n[idx]]; setOrder(n); };
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted">Put these in the right order (top = first)</p>
        {order.map((i, idx) => (
          <div key={i} className="flex items-center gap-2 rounded-xl bg-surface2 px-3 py-2.5">
            <span className="font-display font-bold text-brand-400 w-5">{idx + 1}</span><span className="flex-1 font-medium">{label(i)}</span>
            <button disabled={disabled || idx === 0} onClick={() => move(idx, -1)} aria-label="Move up" className="rounded-lg p-1.5 hover:bg-line disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button disabled={disabled || idx === order.length - 1} onClick={() => move(idx, 1)} aria-label="Move down" className="rounded-lg p-1.5 hover:bg-line disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          </div>
        ))}
        {!disabled && <Button size="lg" className="w-full" onClick={() => onSubmit(order)}>Lock in order</Button>}
      </div>
    );
  }
  if (q.type === "MATCH") {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted">Match each item on the left</p>
        {q.left!.map((l, li) => (
          <div key={li} className="grid grid-cols-2 gap-2 items-center">
            <span className="rounded-xl bg-surface2 px-3 py-2.5 font-medium">{l}</span>
            <select disabled={disabled} value={match[li] ?? ""} onChange={(e) => setMatch(match.map((m, j) => (j === li ? (e.target.value === "" ? null : Number(e.target.value)) : m)))} className="h-11 rounded-xl border border-line bg-surface px-2 text-sm">
              <option value="">Choose…</option>
              {q.right!.map((r) => <option key={r.i} value={r.i}>{r.text}</option>)}
            </select>
          </div>
        ))}
        {!disabled && <Button size="lg" className="w-full" disabled={match.some((m) => m == null)} onClick={() => onSubmit(match)}>Lock in matches</Button>}
      </div>
    );
  }
  return null;
}
