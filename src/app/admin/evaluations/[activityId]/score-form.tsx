"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Input, Textarea, Badge } from "@/components/ui";
import { useAction } from "@/components/client";

type C = { key: string; label: string; max: number; weight: number };
export function ScoreForm({ submissionId, criteria, initial, locked }: { submissionId: string; criteria: C[]; initial: { scores: Record<string, number>; feedback: string; status: string } | null; locked: boolean }) {
  const [scores, setScores] = React.useState<Record<string, string>>(Object.fromEntries(criteria.map((c) => [c.key, initial?.scores?.[c.key]?.toString() ?? ""])));
  const [feedback, setFeedback] = React.useState(initial?.feedback ?? "");
  const { busy, run } = useAction();
  const done = initial?.status === "SUBMITTED";
  const wsum = criteria.reduce((a, c) => a + c.weight, 0) || 1;
  const total = Math.round((criteria.reduce((a, c) => a + ((Number(scores[c.key]) || 0) / c.max) * c.weight, 0) / wsum) * 1000) / 10;
  const save = (submit: boolean) => run(() => api("POST", `/api/admin/evaluations/${submissionId}`, { scores: Object.fromEntries(Object.entries(scores).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])), feedback, submit }), { success: submit ? "Evaluation submitted" : "Draft saved" });
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{criteria.map((c) => <label key={c.key} className="text-sm"><span className="block text-muted mb-1">{c.label} <span className="text-xs">(0–{c.max}, {c.weight}%)</span></span><Input type="number" min={0} max={c.max} step="0.5" value={scores[c.key]} disabled={done || locked} onChange={(e) => setScores({ ...scores, [c.key]: e.target.value })} /></label>)}</div>
      <Textarea rows={2} placeholder="Feedback for the participant (shown after results are published)" value={feedback} disabled={done || locked} onChange={(e) => setFeedback(e.target.value)} />
      <div className="flex items-center gap-2"><Badge tone="brand">Weighted total {total}/100</Badge>
        {done ? <Badge tone="green">Submitted</Badge> : !locked && <><Button size="sm" variant="secondary" disabled={busy} onClick={() => save(false)}>Save draft</Button><Button size="sm" disabled={busy} onClick={() => confirm("Submit this evaluation? You can't change it afterwards.") && save(true)}>Submit evaluation</Button></>}</div>
    </div>
  );
}
