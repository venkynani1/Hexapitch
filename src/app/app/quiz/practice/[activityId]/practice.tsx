"use client";
import * as React from "react";
import Link from "next/link";
import { Check, Loader2, X } from "lucide-react";
import { api } from "@/lib/client";
import { AnswerInput, QuestionPrompt, type PublicQ } from "@/components/quiz/answer-input";
import { Button, Card, Progress, buttonClass } from "@/components/ui";
import { useToast } from "@/components/client";

type Start = { attemptId: string; title: string; questions: PublicQ[]; timeLimitSec: number };
type Result = { score: number; maxScore: number; late: boolean; review: { questionId: string; prompt: string; correct: boolean; explanation: string | null }[] };

export function Practice({ activityId }: { activityId: string }) {
  const toast = useToast();
  const [start, setStart] = React.useState<Start | null>(null);
  const [idx, setIdx] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, unknown>>({});
  const [result, setResult] = React.useState<Result | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function begin() {
    setBusy(true);
    try { setStart(await api<Start>("POST", `/api/activities/${activityId}/attempt`)); setIdx(0); setAnswers({}); setResult(null); }
    catch (e) { toast((e as Error).message, "err"); }
    setBusy(false);
  }
  async function finish(final: Record<string, unknown>) {
    setBusy(true);
    try { setResult(await api<Result>("POST", `/api/quiz/attempts/${start!.attemptId}`, { answers: final })); }
    catch (e) { toast((e as Error).message, "err"); }
    setBusy(false);
  }

  if (!start) return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <p className="font-display text-2xl font-bold">Ready to practise?</p>
      <p className="mt-2 text-muted">Answer at your own pace. You'll see explanations at the end.</p>
      <Button size="lg" className="mt-6" disabled={busy} onClick={begin}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Start</Button>
    </Card>
  );
  if (result) return (
    <Card className="mx-auto max-w-2xl p-6 md:p-8">
      <p className="text-muted">{start.title}</p>
      <p className="font-display text-4xl font-bold mt-1">{result.score}<span className="text-muted text-2xl">/{result.maxScore}</span></p>
      {result.late && <p className="text-sm text-amber-400 mt-1">Submitted after the time limit, so this attempt wasn't scored.</p>}
      <Progress className="mt-4" value={result.maxScore ? result.score / result.maxScore : 0} />
      <ul className="mt-6 space-y-3">
        {result.review.map((r, i) => (
          <li key={r.questionId} className="rounded-xl bg-surface2 p-3">
            <p className="flex gap-2 font-medium">{r.correct ? <Check className="h-5 w-5 text-emerald-400 shrink-0" /> : <X className="h-5 w-5 text-rose-400 shrink-0" />}{i + 1}. {r.prompt}</p>
            {r.explanation && <p className="mt-1 ml-7 text-sm text-muted">{r.explanation}</p>}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-2"><Button onClick={begin} disabled={busy}>Try again</Button><Link href={`/app/activities/${activityId}`} className={buttonClass("secondary")}>Back to activity</Link></div>
    </Card>
  );
  const q = start.questions[idx];
  return (
    <Card className="mx-auto max-w-3xl p-5 md:p-6 space-y-5">
      <div className="flex justify-between text-sm text-muted"><span>{start.title}</span><span>{idx + 1} / {start.questions.length}</span></div>
      <Progress value={idx / start.questions.length} />
      <QuestionPrompt q={q} />
      <AnswerInput q={q} disabled={busy} onSubmit={(a) => {
        const next = { ...answers, [q.id]: a };
        setAnswers(next);
        if (idx + 1 < start.questions.length) setIdx(idx + 1); else finish(next);
      }} />
    </Card>
  );
}
