"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Field, Input, Select, Textarea, Badge } from "@/components/ui";
import { useAction } from "@/components/client";

type Q = { id: string; prompt: string; type: string; topic: string | null; difficulty: string; bank: string };
type Init = { id?: string; title: string; description: string; mode: string; settings: { randomizeQuestions: boolean; randomizeOptions: boolean; speedBonus: boolean; showExplanations: boolean; lives: number }; questionIds: string[] };

export function QuizBuilder({ questions, initial, modes }: { questions: Q[]; initial?: Init; modes: Record<string, string> }) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [v, setV] = React.useState<Init>(initial ?? { title: "", description: "", mode: "CLASSIC", settings: { randomizeQuestions: false, randomizeOptions: true, speedBonus: true, showExplanations: true, lives: 3 }, questionIds: [] });
  const [q, setQ] = React.useState("");
  const [diff, setDiff] = React.useState("");
  const byId = new Map(questions.map((x) => [x.id, x]));
  const pool = questions.filter((x) => !v.questionIds.includes(x.id) && (!q || `${x.prompt} ${x.topic}`.toLowerCase().includes(q.toLowerCase())) && (!diff || x.difficulty === diff));
  const move = (i: number, d: number) => { const n = [...v.questionIds]; [n[i], n[i + d]] = [n[i + d], n[i]]; setV({ ...v, questionIds: n }); };
  const st = (k: keyof Init["settings"], val: boolean | number) => setV({ ...v, settings: { ...v.settings, [k]: val } });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card className="p-5 space-y-4">
        <Field label="Title"><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
        <Field label="Description"><Textarea rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></Field>
        <Field label="Mode" hint={modes[v.mode]}><Select value={v.mode} onChange={(e) => setV({ ...v, mode: e.target.value })}>{Object.keys(modes).map((m) => <option key={m} value={m}>{m.toLowerCase()}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {([["randomizeQuestions", "Randomise question order"], ["randomizeOptions", "Randomise answer options"], ["speedBonus", "Speed bonus"], ["showExplanations", "Show explanations on reveal"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={v.settings[k]} onChange={(e) => st(k, e.target.checked)} />{l}</label>)}
        </div>
        {v.mode === "SURVIVAL" && <Field label="Lives"><Input type="number" min={1} max={10} value={v.settings.lives} onChange={(e) => st("lives", Number(e.target.value))} /></Field>}
        <div>
          <p className="text-sm font-medium mb-2">Questions in this quiz ({v.questionIds.length})</p>
          <ol className="space-y-1.5">{v.questionIds.map((id, i) => { const x = byId.get(id); return x ? (
            <li key={id} className="flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-sm"><span className="w-5 text-muted">{i + 1}</span><span className="flex-1 truncate">{x.prompt}</span><Badge>{x.type.toLowerCase()}</Badge>
              <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button><button aria-label="Move down" disabled={i === v.questionIds.length - 1} onClick={() => move(i, 1)} className="p-1 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
              <button aria-label="Remove" onClick={() => setV({ ...v, questionIds: v.questionIds.filter((y) => y !== id) })} className="p-1 text-muted hover:text-rose-500"><X className="h-4 w-4" /></button></li>
          ) : null; })}</ol>
          {!v.questionIds.length && <p className="text-sm text-muted">Add questions from the bank on the right.</p>}
        </div>
        <div className="flex gap-2">
          <Button disabled={busy || v.title.length < 2 || !v.questionIds.length} onClick={async () => {
            const r = await run(() => api<{ id?: string }>(v.id ? "PATCH" : "POST", v.id ? `/api/admin/quizzes/${v.id}` : "/api/admin/quizzes", v), { success: "Quiz saved" });
            if (r && !v.id && r.id) router.push(`/admin/quizzes/${r.id}`);
          }}>Save quiz</Button>
          {v.id && <Button variant="danger" disabled={busy} onClick={async () => { if (!confirm("Delete this quiz?")) return; const r = await run(() => api("DELETE", `/api/admin/quizzes/${v.id}`), { success: "Deleted" }); if (r) router.push("/admin/quizzes"); }}>Delete</Button>}
        </div>
      </Card>
      <Card className="p-5">
        <p className="font-medium mb-3">Question bank</p>
        <div className="flex gap-2 mb-3"><Input placeholder="Search questions or topics" value={q} onChange={(e) => setQ(e.target.value)} /><Select className="w-32" value={diff} onChange={(e) => setDiff(e.target.value)}><option value="">Any level</option><option>EASY</option><option>MEDIUM</option><option>HARD</option></Select></div>
        <ul className="space-y-1.5 max-h-[600px] overflow-y-auto">{pool.map((x) => (
          <li key={x.id}><button onClick={() => setV({ ...v, questionIds: [...v.questionIds, x.id] })} className="w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:border-brand-500/50"><span className="block truncate">{x.prompt}</span><span className="text-xs text-muted">{x.bank} · {x.type.toLowerCase()} · {x.difficulty.toLowerCase()}{x.topic ? ` · ${x.topic}` : ""}</span></button></li>
        ))}</ul>
      </Card>
    </div>
  );
}
