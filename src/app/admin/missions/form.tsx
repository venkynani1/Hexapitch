"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ModalButton, useAction } from "@/components/client";

type Opt = { id: string; name: string };
type Stage = { title: string; hint?: string; kind: string; answer?: string; answerHash?: string; refId?: string };
type Init = { title: string; description: string; type: string; hidden: boolean; stages: Stage[]; startAt: string | Date | null; endAt: string | Date | null; xpReward: number; coinReward: number; achievementId: string | null; seasonId: string | null; maxCompletions: number | null; surpriseDrop: boolean; active: boolean };
const local = (d: string | Date | null) => (d ? new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function MissionForm({ opts, id, initial }: { opts: { types: string[]; kinds: Record<string, string>; seasons: Opt[]; achievements: Opt[]; activities: Opt[] }; id?: string; initial?: Init }) {
  return <ModalButton label={id ? "Edit" : "New mission"} title={id ? "Edit mission" : "New mission"} variant={id ? "ghost" : "primary"} size={id ? "sm" : "md"} wide>{(close) => <Inner opts={opts} id={id} initial={initial} close={close} />}</ModalButton>;
}

function Inner({ opts, id, initial, close }: { opts: Parameters<typeof MissionForm>[0]["opts"]; id?: string; initial?: Init; close: () => void }) {
  const { busy, run } = useAction();
  const [v, setV] = React.useState({ title: initial?.title ?? "", description: initial?.description ?? "", type: initial?.type ?? "DAILY", hidden: initial?.hidden ?? false, startAt: local(initial?.startAt ?? null), endAt: local(initial?.endAt ?? null), xpReward: initial?.xpReward ?? 30, coinReward: initial?.coinReward ?? 10, achievementId: initial?.achievementId ?? "", seasonId: initial?.seasonId ?? "", maxCompletions: initial?.maxCompletions ?? "", surpriseDrop: initial?.surpriseDrop ?? false, active: initial?.active ?? true });
  const [stages, setStages] = React.useState<Stage[]>(initial?.stages ?? [{ title: "", kind: "CODE", answer: "" }]);
  const set = (k: string, val: unknown) => setV({ ...v, [k]: val });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Title"><Input value={v.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Type"><Select value={v.type} onChange={(e) => set("type", e.target.value)}>{opts.types.map((t) => <option key={t} value={t}>{t.toLowerCase()}</option>)}</Select></Field>
        <Field label="Description" className="md:col-span-2"><Textarea rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Starts"><Input type="datetime-local" value={v.startAt} onChange={(e) => set("startAt", e.target.value)} /></Field>
        <Field label="Ends"><Input type="datetime-local" value={v.endAt} onChange={(e) => set("endAt", e.target.value)} /></Field>
        <Field label="XP"><Input type="number" value={v.xpReward} onChange={(e) => set("xpReward", e.target.value)} /></Field>
        <Field label="HexaCoins"><Input type="number" value={v.coinReward} onChange={(e) => set("coinReward", e.target.value)} /></Field>
        <Field label="Achievement on completion"><Select value={v.achievementId} onChange={(e) => set("achievementId", e.target.value)}><option value="">None</option>{opts.achievements.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        <Field label="Season"><Select value={v.seasonId} onChange={(e) => set("seasonId", e.target.value)}><option value="">None</option>{opts.seasons.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        <Field label="Max completions" hint="For first-come drops"><Input type="number" value={String(v.maxCompletions)} onChange={(e) => set("maxCompletions", e.target.value)} /></Field>
        <div className="flex flex-col gap-2 text-sm md:pt-6">
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500" checked={v.hidden} onChange={(e) => set("hidden", e.target.checked)} />Hidden until discovered</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500" checked={v.surpriseDrop} onChange={(e) => set("surpriseDrop", e.target.checked)} />Surprise drop (countdown)</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500" checked={v.active} onChange={(e) => set("active", e.target.checked)} />Active</label>
        </div>
      </div>
      <div className="space-y-2"><p className="text-sm font-medium">Stages</p>
        {stages.map((s, i) => (
          <div key={i} className="rounded-xl border border-line p-3 grid gap-2 md:grid-cols-2">
            <Input placeholder={`Stage ${i + 1} title`} value={s.title} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <Select value={s.kind} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))}>{Object.entries(opts.kinds).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
            <Input placeholder="Hint (optional)" value={s.hint ?? ""} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, hint: e.target.value } : x)))} />
            {(s.kind === "CODE" || s.kind === "CLUE") && <Input placeholder={s.answerHash ? "Answer (leave blank to keep current)" : "Answer"} value={s.answer ?? ""} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />}
            {s.kind === "ACTIVITY" && <Select value={s.refId ?? ""} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, refId: e.target.value } : x)))}><option value="">Choose activity…</option>{opts.activities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select>}
            {["LEARNING", "QUIZ"].includes(s.kind) && <Input placeholder="Resource / quiz ID" value={s.refId ?? ""} onChange={(e) => setStages(stages.map((x, j) => (j === i ? { ...x, refId: e.target.value } : x)))} />}
            {stages.length > 1 && <button type="button" onClick={() => setStages(stages.filter((_, j) => j !== i))} className="text-sm text-rose-500 inline-flex items-center gap-1 justify-self-start"><Trash2 className="h-4 w-4" />Remove stage</button>}
          </div>
        ))}
        {stages.length < 10 && <Button type="button" size="sm" variant="secondary" onClick={() => setStages([...stages, { title: "", kind: "CODE", answer: "" }])}><Plus className="h-4 w-4" />Add stage</Button>}
      </div>
      <Button disabled={busy} onClick={async () => {
        const payload = { ...v, xpReward: Number(v.xpReward), coinReward: Number(v.coinReward), maxCompletions: v.maxCompletions === "" ? null : Number(v.maxCompletions), achievementId: v.achievementId || null, seasonId: v.seasonId || null, startAt: v.startAt ? new Date(v.startAt).toISOString() : null, endAt: v.endAt ? new Date(v.endAt).toISOString() : null,
          stages: stages.map((s) => ({ title: s.title, hint: s.hint || undefined, kind: s.kind, refId: s.refId || undefined, answer: s.answer || undefined, answerHash: s.answer ? undefined : s.answerHash })) };
        const r = await run(() => api(id ? "PATCH" : "POST", id ? `/api/admin/crud/mission/${id}` : "/api/admin/crud/mission", payload), { success: "Mission saved" });
        if (r) close();
      }}>Save mission</Button>
    </div>
  );
}
