"use client";
import * as React from "react";
import Link from "next/link";
import { Check, Lock, Sparkles } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Button, Card, Input, Progress } from "@/components/ui";
import { useAction, useCountdown, useToast } from "@/components/client";
import { cn } from "@/lib/utils";

type M = { id: string; title: string; description: string; type: string; surpriseDrop: boolean; startAt: Date | string | null; endAt: Date | string | null; xpReward: number; coinReward: number; stages: { title: string; hint?: string; kind: string; refId?: string; done: boolean }[]; stageIndex: number; completedAt: Date | string | null; live: boolean; upcoming: boolean; full: boolean; completions: number };

export function MissionCard({ m }: { m: M }) {
  const { busy, run } = useAction();
  const toast = useToast();
  const [answer, setAnswer] = React.useState("");
  const endsIn = useCountdown(m.surpriseDrop && m.endAt ? new Date(m.endAt).getTime() : null);
  const startsIn = useCountdown(m.upcoming && m.startAt ? new Date(m.startAt).getTime() : null);
  const stage = m.stages[m.stageIndex];
  const fmt = (ms: number) => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); return h > 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`; };
  const submit = async (ans?: string) => {
    const r = await run(() => api<{ correct: boolean; completed?: boolean }>("POST", "/api/missions/advance", { missionId: m.id, answer: ans }));
    if (r && !r.correct) toast(stage.kind === "CODE" || stage.kind === "CLUE" ? "Not quite — try again" : "Not done yet — complete the step first", "err");
    else if (r?.completed) toast(`Mission complete! +${m.xpReward} XP`);
    setAnswer("");
  };
  return (
    <Card className={cn("p-5", m.surpriseDrop && "border-amber-500/50", m.completedAt && "opacity-80")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap gap-1.5 mb-1"><Badge tone={m.surpriseDrop ? "amber" : m.type === "HIDDEN" ? "brand" : "default"}>{m.type.replace("_", "-").toLowerCase()}</Badge>{m.completedAt && <Badge tone="green"><Check className="h-3 w-3" />Done</Badge>}</div>
          <p className="font-display text-lg font-semibold">{m.title}</p>
        </div>
        <div className="text-right text-sm shrink-0"><p className="text-cyan-400 font-semibold">+{m.xpReward} XP</p><p className="text-amber-300">+{m.coinReward} coins</p></div>
      </div>
      <p className="mt-1 text-sm text-muted">{m.description}</p>
      {endsIn != null && endsIn > 0 && <p className="mt-2 text-sm text-amber-300 tabular-nums">Ends in {fmt(endsIn)}{m.full ? " · all spots claimed" : ""}</p>}
      {startsIn != null && startsIn > 0 && <p className="mt-2 text-sm text-cyan-300 tabular-nums">Starts in {fmt(startsIn)}</p>}
      {m.stages.length > 1 && <Progress className="mt-3 h-1.5" value={m.completedAt ? 1 : m.stageIndex / m.stages.length} />}
      <ol className="mt-3 space-y-1.5">
        {m.stages.map((s, i) => (
          <li key={i} className={cn("flex items-start gap-2 text-sm", i > m.stageIndex && !m.completedAt && "text-muted")}>
            {s.done ? <Check className="h-4 w-4 text-emerald-400 mt-0.5" /> : i === m.stageIndex ? <Sparkles className="h-4 w-4 text-cyan-400 mt-0.5" /> : <Lock className="h-4 w-4 mt-0.5" />}
            <span>{i <= m.stageIndex || m.completedAt ? s.title : "Locked stage"}{s.hint && i === m.stageIndex && !m.completedAt && <span className="block text-xs text-muted">Hint: {s.hint}</span>}</span>
          </li>
        ))}
      </ol>
      {m.live && !m.completedAt && !m.full && stage && (
        <div className="mt-4">
          {(stage.kind === "CODE" || stage.kind === "CLUE") && (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(answer); }}>
              <Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer" autoComplete="off" />
              <Button disabled={busy || !answer.trim()}>Submit</Button>
            </form>
          )}
          {stage.kind === "ACK" && <Button disabled={busy} onClick={() => submit()}>Mark as done</Button>}
          {["ACTIVITY", "LEARNING", "QUIZ", "POST"].includes(stage.kind) && (
            <div className="flex flex-wrap gap-2">
              {stage.kind === "ACTIVITY" && stage.refId && <Link className="text-sm text-brand-400 underline self-center" href={`/app/activities/${stage.refId}`}>Go to activity</Link>}
              {stage.kind === "POST" && <Link className="text-sm text-brand-400 underline self-center" href="/app/community">Go to community</Link>}
              {stage.kind === "LEARNING" && <Link className="text-sm text-brand-400 underline self-center" href="/app/learn">Open Learning Hub</Link>}
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => submit()}>Check progress</Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
