"use client";
import * as React from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { useAction, useToast } from "@/components/client";

const KINDS = { QUIZ_QUESTIONS: "Quiz questions", ACTIVITY_IDEAS: "Activity ideas", PUZZLE_CLUES: "Puzzle clues", MYSTERY_STORY: "Mystery storyline", HOST_SCRIPT: "Host script", INSTRUCTIONS: "Activity instructions", SCORING: "Suggested scoring", RUBRIC: "Evaluation rubric", PROMO: "Promotional announcement", FEEDBACK_QUESTIONS: "Feedback questions" };
const APPLY: Record<string, string> = { QUIZ_QUESTIONS: "Add to question bank", RUBRIC: "Create rubric", PROMO: "Create draft announcement", MYSTERY_STORY: "Create draft multi-stage mission" };

export function Studio({ banks }: { banks: { id: string; name: string }[] }) {
  const toast = useToast();
  const { busy, run } = useAction();
  const [v, setV] = React.useState({ kind: "QUIZ_QUESTIONS", audienceSize: 150, durationMinutes: 45, experience: "Fresh engineering graduates", objective: "Warm up before onboarding and build connection", theme: "Cloud & AI", difficulty: "MEDIUM", participation: "TEAM", count: 5 });
  const [gen, setGen] = React.useState<{ id: string; kind: string } | null>(null);
  const [text, setText] = React.useState("");
  const [bankId, setBankId] = React.useState(banks[0]?.id ?? "");
  const set = (k: string, val: unknown) => setV({ ...v, [k]: val });
  return (
    <div className="grid gap-6 xl:grid-cols-5">
      <Card className="xl:col-span-2 p-5 space-y-3">
        <Field label="What do you need?"><Select value={v.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Audience size"><Input type="number" value={v.audienceSize} onChange={(e) => set("audienceSize", Number(e.target.value))} /></Field>
          <Field label="Duration (min)"><Input type="number" value={v.durationMinutes} onChange={(e) => set("durationMinutes", Number(e.target.value))} /></Field>
          <Field label="Difficulty"><Select value={v.difficulty} onChange={(e) => set("difficulty", e.target.value)}><option>EASY</option><option>MEDIUM</option><option>HARD</option></Select></Field>
          <Field label="Participation"><Select value={v.participation} onChange={(e) => set("participation", e.target.value)}><option value="INDIVIDUAL">Individual</option><option value="TEAM">Team</option></Select></Field>
        </div>
        <Field label="Audience experience"><Input value={v.experience} onChange={(e) => set("experience", e.target.value)} /></Field>
        <Field label="Objective"><Input value={v.objective} onChange={(e) => set("objective", e.target.value)} /></Field>
        <Field label="Theme"><Input value={v.theme} onChange={(e) => set("theme", e.target.value)} /></Field>
        <Field label="How many items"><Input type="number" min={1} max={15} value={v.count} onChange={(e) => set("count", Number(e.target.value))} /></Field>
        <Button disabled={busy} onClick={async () => { const g = await run(() => api<{ id: string; kind: string; output: unknown }>("POST", "/api/admin/ai", v), { refresh: false }); if (g) { setGen(g); setText(JSON.stringify(g.output, null, 2)); } }}><Sparkles className="h-4 w-4" />Generate</Button>
      </Card>
      <Card className="xl:col-span-3 p-5 space-y-3">
        <p className="font-medium">Editable preview</p>
        {gen ? (
          <>
            <p className="text-sm text-muted">Review and edit before anything is published. {v.kind === "QUIZ_QUESTIONS" && "Verify every suggested answer and explanation."}</p>
            <Textarea rows={22} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="flex flex-wrap items-end gap-2">
              {gen.kind === "QUIZ_QUESTIONS" && <Field label="Question bank" className="w-56"><Select value={bankId} onChange={(e) => setBankId(e.target.value)}>{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
              <Button disabled={busy} onClick={async () => {
                let output: unknown; try { output = JSON.parse(text); } catch { toast("The preview isn't valid JSON", "err"); return; }
                const r = await run(() => api<{ created: { type: string }[] }>("POST", `/api/admin/ai/${gen.id}`, { action: "approve", output, bankId }), { success: "Approved" });
                if (r) { toast(r.created.length ? `Created ${r.created.length} ${r.created[0].type.toLowerCase()}(s) as drafts` : "Approved — copy the content where you need it"); setGen(null); }
              }}>{APPLY[gen.kind] ? `Approve & ${APPLY[gen.kind].toLowerCase()}` : "Approve"}</Button>
              <Button variant="ghost" disabled={busy} onClick={async () => { await run(() => api("POST", `/api/admin/ai/${gen.id}`, { action: "discard" })); setGen(null); }}>Discard</Button>
            </div>
          </>
        ) : <p className="text-sm text-muted">Generated content appears here for review. Nothing is published without approval.</p>}
      </Card>
    </div>
  );
}
