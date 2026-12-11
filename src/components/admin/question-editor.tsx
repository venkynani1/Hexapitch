"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select, Textarea } from "../ui";
import { useAction } from "../client";

const TYPES = { SINGLE: "Single answer", MULTIPLE: "Multiple answers", TRUE_FALSE: "True / false", FILL_BLANK: "Fill in the blank", NUMERIC: "Numeric", IMAGE: "Image question", AUDIO: "Audio question", CODE_OUTPUT: "Code output", MATCH: "Match the following", ORDER: "Arrange in order", OPEN: "Open-ended" };
type Q = { id?: string; type: string; prompt: string; code?: string | null; mediaUrl?: string | null; options?: unknown; answer?: unknown; explanation?: string | null; topic?: string | null; difficulty?: string; points?: number; timeLimit?: number };

export function QuestionEditor({ bankId, initial, onDone }: { bankId: string; initial?: Q; onDone?: () => void }) {
  const [type, setType] = React.useState(initial?.type ?? "SINGLE");
  const [prompt, setPrompt] = React.useState(initial?.prompt ?? "");
  const [code, setCode] = React.useState(initial?.code ?? "");
  const [media, setMedia] = React.useState(initial?.mediaUrl ?? "");
  const [opts, setOpts] = React.useState<string[]>(Array.isArray(initial?.options) ? (initial!.options as string[]) : ["", "", "", ""]);
  const [correct, setCorrect] = React.useState<number[]>(Array.isArray(initial?.answer) && typeof (initial!.answer as unknown[])[0] === "number" ? (initial!.answer as number[]) : [0]);
  const [accepted, setAccepted] = React.useState(Array.isArray(initial?.answer) && typeof (initial!.answer as unknown[])[0] === "string" ? (initial!.answer as string[]).join(" | ") : "");
  const num = (initial?.answer ?? {}) as { value?: number; tolerance?: number };
  const [numeric, setNumeric] = React.useState({ value: String(num.value ?? ""), tolerance: String(num.tolerance ?? 0) });
  const m = (initial?.options ?? {}) as { left?: string[]; right?: string[] };
  const [pairs, setPairs] = React.useState<[string, string][]>(m.left ? m.left.map((l, i) => [l, m.right![i]]) : [["", ""], ["", ""], ["", ""]]);
  const [meta, setMeta] = React.useState({ explanation: initial?.explanation ?? "", topic: initial?.topic ?? "", difficulty: initial?.difficulty ?? "MEDIUM", points: String(initial?.points ?? 100), timeLimit: String(initial?.timeLimit ?? 20) });
  const { busy, run } = useAction();
  const optionTypes = ["SINGLE", "MULTIPLE", "IMAGE", "AUDIO", "CODE_OUTPUT"].includes(type);

  async function save() {
    let options: unknown = null, answer: unknown = null;
    if (optionTypes) { options = opts.filter((o) => o.trim()); answer = type === "MULTIPLE" ? correct : [correct[0] ?? 0]; }
    if (type === "TRUE_FALSE") answer = [correct[0] ?? 0];
    if (type === "FILL_BLANK") answer = accepted.split("|").map((s) => s.trim()).filter(Boolean);
    if (type === "NUMERIC") answer = { value: Number(numeric.value), tolerance: Number(numeric.tolerance) || 0 };
    if (type === "ORDER") options = opts.filter((o) => o.trim());
    if (type === "MATCH") { const p = pairs.filter(([l, r]) => l && r); options = { left: p.map((x) => x[0]), right: p.map((x) => x[1]) }; }
    const payload = { bankId, type, prompt, code: code || null, mediaUrl: media || null, options, answer, explanation: meta.explanation || null, topic: meta.topic || null, difficulty: meta.difficulty, points: Number(meta.points), timeLimit: Number(meta.timeLimit), tags: [] };
    const r = await run(() => api(initial?.id ? "PATCH" : "POST", initial?.id ? `/api/admin/crud/question/${initial.id}` : "/api/admin/crud/question", payload), { success: "Question saved" });
    if (r) onDone?.();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Type"><Select value={type} onChange={(e) => { setType(e.target.value); setCorrect([0]); }}>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Topic"><Input value={meta.topic} onChange={(e) => setMeta({ ...meta, topic: e.target.value })} /></Field>
        <Field label="Difficulty"><Select value={meta.difficulty} onChange={(e) => setMeta({ ...meta, difficulty: e.target.value })}><option>EASY</option><option>MEDIUM</option><option>HARD</option></Select></Field>
      </div>
      <Field label="Question"><Textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></Field>
      {type === "CODE_OUTPUT" && <Field label="Code"><Textarea rows={4} className="font-mono" value={code} onChange={(e) => setCode(e.target.value)} /></Field>}
      {(type === "IMAGE" || type === "AUDIO") && <Field label={type === "IMAGE" ? "Image URL" : "Audio URL"}><Input value={media} onChange={(e) => setMedia(e.target.value)} /></Field>}
      {(optionTypes || type === "ORDER") && (
        <div className="space-y-2"><span className="text-sm font-medium">{type === "ORDER" ? "Items in the correct order" : "Options — tick the correct answer"}{type === "MULTIPLE" && "s"}</span>
          {opts.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              {optionTypes && <input type={type === "MULTIPLE" ? "checkbox" : "radio"} name="correct" aria-label={`Option ${i + 1} correct`} className="h-4 w-4 accent-emerald-500" checked={correct.includes(i)} onChange={() => setCorrect(type === "MULTIPLE" ? (correct.includes(i) ? correct.filter((x) => x !== i) : [...correct, i]) : [i])} />}
              {type === "ORDER" && <span className="w-5 text-sm text-muted">{i + 1}</span>}
              <Input value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
              <button type="button" aria-label="Remove" onClick={() => { setOpts(opts.filter((_, j) => j !== i)); setCorrect(correct.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))); }} className="p-2 text-muted hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {opts.length < 6 && <Button type="button" size="sm" variant="secondary" onClick={() => setOpts([...opts, ""])}><Plus className="h-4 w-4" />Add</Button>}
        </div>
      )}
      {type === "TRUE_FALSE" && <div className="flex gap-4 text-sm">{["True", "False"].map((l, i) => <label key={l} className="flex items-center gap-2"><input type="radio" name="tf" className="accent-emerald-500" checked={correct[0] === i} onChange={() => setCorrect([i])} />{l}</label>)}</div>}
      {type === "FILL_BLANK" && <Field label="Accepted answers" hint="Separate alternatives with |  (case-insensitive)"><Input value={accepted} onChange={(e) => setAccepted(e.target.value)} placeholder="DISTINCT | distinct" /></Field>}
      {type === "NUMERIC" && <div className="grid grid-cols-2 gap-3"><Field label="Correct value"><Input type="number" step="any" value={numeric.value} onChange={(e) => setNumeric({ ...numeric, value: e.target.value })} /></Field><Field label="Tolerance ±"><Input type="number" step="any" value={numeric.tolerance} onChange={(e) => setNumeric({ ...numeric, tolerance: e.target.value })} /></Field></div>}
      {type === "MATCH" && (
        <div className="space-y-2"><span className="text-sm font-medium">Correct pairs (players see the right column shuffled)</span>
          {pairs.map((p, i) => <div key={i} className="flex gap-2"><Input value={p[0]} placeholder="Left" onChange={(e) => setPairs(pairs.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))} /><Input value={p[1]} placeholder="Right" onChange={(e) => setPairs(pairs.map((x, j) => (j === i ? [x[0], e.target.value] : x)))} /></div>)}
          <Button type="button" size="sm" variant="secondary" onClick={() => setPairs([...pairs, ["", ""]])}><Plus className="h-4 w-4" />Add pair</Button>
        </div>
      )}
      {type === "OPEN" && <p className="text-sm text-muted">Open answers are recorded for review and aren't auto-scored.</p>}
      <Field label="Explanation (shown after reveal)"><Textarea rows={2} value={meta.explanation} onChange={(e) => setMeta({ ...meta, explanation: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Points"><Input type="number" value={meta.points} onChange={(e) => setMeta({ ...meta, points: e.target.value })} /></Field><Field label="Time limit (seconds)"><Input type="number" value={meta.timeLimit} onChange={(e) => setMeta({ ...meta, timeLimit: e.target.value })} /></Field></div>
      <Button disabled={busy || prompt.length < 3} onClick={save}>Save question</Button>
    </div>
  );
}
