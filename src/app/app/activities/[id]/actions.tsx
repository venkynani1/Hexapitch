"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, ExternalLink, Gamepad2, Loader2, Play, Star, Users, Video } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Button, Card, Field, Input, Textarea, buttonClass } from "@/components/ui";
import { useAction, useToast } from "@/components/client";
import { cn } from "@/lib/utils";

type Props = {
  activity: { id: string; type: string; status: string; participation: string; registrationRequired: boolean; meetingUrl: string | null; externalUrl: string | null; quizId: string | null; feedbackEnabled: boolean; submission: boolean; gameSlug: string | null; gameMode: string | null; maxTeamSize: number | null; endAt: string | null };
  eligible: boolean; reason?: string; regOpen: boolean;
  registration: { status: string; attended: boolean; score: number | null; rank: number | null } | null;
  team: { id: string; name: string; code: string; captain: boolean; members: string[] } | null;
  submission: { title: string; text: string | null; links: { kind: string; url: string }[]; status: string; finalScore: number | null; fileUrl: string | null; feedback: string[] } | null;
  feedback: { rating: number; comment: string | null } | null;
  liveSessionId: string | null;
  bestAttempt: { score: number; max: number } | null;
  certificateCode: string | null;
};

export function ActivityActions(p: Props) {
  const { busy, run } = useAction();
  const router = useRouter();
  const a = p.activity;
  const registered = p.registration?.status === "REGISTERED";
  const waitlisted = p.registration?.status === "WAITLISTED";
  const isLive = a.status === "LIVE";
  const done = ["COMPLETED", "RESULTS_PUBLISHED"].includes(a.status);
  const canPlay = registered || !a.registrationRequired;

  return (
    <Card className="p-5 md:p-6 space-y-5">
      {/* Registration */}
      <div className="flex flex-wrap items-center gap-3">
        {registered && <Badge tone="green" className="text-sm px-3 py-1">You're registered</Badge>}
        {waitlisted && <Badge tone="amber" className="text-sm px-3 py-1">You're on the waitlist — we'll notify you if a spot opens</Badge>}
        {p.registration?.attended && <Badge tone="cyan" className="text-sm px-3 py-1">Participated</Badge>}
        {p.registration?.rank && <Badge tone="brand" className="text-sm px-3 py-1">Rank #{p.registration.rank}</Badge>}
        {!p.eligible && <p className="text-sm text-muted">{p.reason}</p>}
        {p.eligible && a.registrationRequired && !registered && !waitlisted && a.participation === "INDIVIDUAL" && (
          p.regOpen ? <Button size="lg" disabled={busy} onClick={() => run(() => api("POST", `/api/activities/${a.id}/register`), { success: "Registered. See you there!" })}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Register</Button>
            : !done && <p className="text-sm text-muted">Registration isn't open right now.</p>
        )}
        {(registered || waitlisted) && !p.registration?.attended && !done && !p.team && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => confirm("Cancel your registration?") && run(() => api("DELETE", `/api/activities/${a.id}/register`), { success: "Registration cancelled" })}>Cancel registration</Button>
        )}
      </div>

      {/* Teams */}
      {a.participation === "TEAM" && p.eligible && !done && <TeamPanel {...p} />}

      {/* Primary experience by type */}
      {a.meetingUrl && canPlay && !done && (
        <a href={a.meetingUrl} target="_blank" rel="noopener noreferrer" className={buttonClass(isLive ? "danger" : "secondary", "lg")}><Video className="h-5 w-5" />{isLive ? "Join the session now" : "Session link"}</a>
      )}
      {a.externalUrl && canPlay && (
        <a href={a.externalUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary")}><ExternalLink className="h-4 w-4" />Open resource</a>
      )}
      {a.type === "LIVE_QUIZ" && canPlay && (
        p.liveSessionId ? (
          <Button size="lg" variant="danger" disabled={busy} onClick={async () => {
            const r = await run(() => api<{ sessionId: string }>("POST", `/api/activities/${a.id}/join-quiz`), { refresh: false });
            if (r) router.push(`/app/quiz/${r.sessionId}`);
          }}><Play className="h-5 w-5" />Join the live quiz</Button>
        ) : !done && <p className="text-sm text-muted">The host will open the quiz lobby at start time. You can also join with a code from the <Link className="text-brand-400 underline" href="/app/live">Live Events</Link> page.</p>
      )}
      {a.type === "SELF_PACED_QUIZ" && canPlay && a.quizId && (
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/app/quiz/practice/${a.id}`} className={buttonClass("primary", "lg")}><Play className="h-5 w-5" />{p.bestAttempt ? "Try again" : "Start quiz"}</Link>
          {p.bestAttempt && <span className="text-sm text-muted">Best score: {p.bestAttempt.score}/{p.bestAttempt.max}</span>}
        </div>
      )}
      {a.gameSlug && canPlay && !done && (
        <Link href={`/app/play/${a.gameSlug}?activity=${a.id}`} className={buttonClass(isLive ? "danger" : "primary", "lg")}><Gamepad2 className="h-5 w-5" />Open game</Link>
      )}

      {a.submission && (registered || !a.registrationRequired) && <SubmissionPanel activityId={a.id} existing={p.submission} closed={done || (!!a.endAt && new Date(a.endAt) < new Date())} />}

      {p.certificateCode && (
        <Link href={`/app/certificates/${p.certificateCode}`} className={buttonClass("secondary")}><Award className="h-4 w-4" />View certificate</Link>
      )}

      {a.feedbackEnabled && p.registration && (p.registration.attended || done) && <FeedbackPanel activityId={a.id} existing={p.feedback} />}
    </Card>
  );
}

function TeamPanel(p: Props) {
  const { busy, run } = useAction();
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const toast = useToast();
  if (p.team) {
    return (
      <div className="rounded-2xl border border-line bg-surface2/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-sm text-muted">Your team</p><p className="font-display text-xl font-semibold">{p.team.name}</p></div>
          <button className="rounded-xl border border-dashed border-brand-400 px-3 py-2 text-left" onClick={() => { navigator.clipboard?.writeText(p.team!.code); toast("Team code copied"); }}>
            <span className="block text-xs text-muted">Invite code (tap to copy)</span><span className="font-mono text-lg tracking-widest">{p.team.code}</span>
          </button>
        </div>
        <p className="mt-3 text-sm"><Users className="inline h-4 w-4 mr-1 text-muted" />{p.team.members.join(", ")} <span className="text-muted">({p.team.members.length}/{p.activity.maxTeamSize})</span></p>
        <Button variant="ghost" size="sm" className="mt-2" disabled={busy} onClick={() => confirm("Leave this team?") && run(() => api("POST", `/api/teams/${p.team!.id}/leave`), { success: "You left the team" })}>Leave team</Button>
      </div>
    );
  }
  if (!p.regOpen) return <p className="text-sm text-muted">Team registration is closed.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form className="rounded-2xl border border-line p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => api("POST", `/api/activities/${p.activity.id}/teams`, { name }), { success: "Team created — share the code!" }); }}>
        <p className="font-semibold">Start a team</p>
        <Input placeholder="Team name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} />
        <Button disabled={busy} className="w-full">Create team</Button>
      </form>
      <form className="rounded-2xl border border-line p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => api("POST", `/api/teams/join`, { code }), { success: "You joined the team" }); }}>
        <p className="font-semibold">Join with a code</p>
        <Input placeholder="e.g. 7KQ2MX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required className="font-mono tracking-widest uppercase" />
        <Button disabled={busy} variant="secondary" className="w-full">Join team</Button>
      </form>
      <p className="md:col-span-2 text-xs text-muted">No team yet? Find teammates in <Link href="/app/community/squad" className="text-brand-400 underline">Find My Squad</Link>.</p>
    </div>
  );
}

function SubmissionPanel({ activityId, existing, closed }: { activityId: string; existing: Props["submission"]; closed: boolean }) {
  const { busy, run } = useAction();
  const [title, setTitle] = React.useState(existing?.title ?? "");
  const [text, setText] = React.useState(existing?.text ?? "");
  const [links, setLinks] = React.useState<{ kind: string; url: string }[]>(existing?.links?.length ? existing.links : [{ kind: "GITHUB", url: "" }]);
  const [file, setFile] = React.useState<File | null>(null);
  const locked = closed || (existing && existing.status !== "SUBMITTED");

  if (locked && existing) {
    return (
      <div className="rounded-2xl border border-line p-4 space-y-2">
        <div className="flex items-center gap-2"><p className="font-semibold">Your submission</p><Badge tone={existing.status === "SCORED" ? "green" : "amber"}>{existing.status.replace("_", " ").toLowerCase()}</Badge></div>
        <p className="font-medium">{existing.title}</p>
        {existing.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-brand-400 break-all">{l.kind}: {l.url}</a>)}
        {existing.fileUrl && <a href={existing.fileUrl} className="block text-sm text-brand-400">Download your file</a>}
        {existing.finalScore != null && <p className="text-sm">Final score: <strong>{existing.finalScore}</strong>/100</p>}
        {existing.feedback.map((f, i) => <p key={i} className="text-sm text-muted border-l-2 border-brand-500 pl-3">“{f}”</p>)}
      </div>
    );
  }
  if (closed) return <p className="text-sm text-muted">Submissions are closed.</p>;
  return (
    <form className="rounded-2xl border border-line p-4 space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      await run(async () => {
        let fileId: string | undefined;
        if (file) {
          const fd = new FormData(); fd.append("file", file); fd.append("purpose", "SUBMISSION");
          fileId = (await api<{ id: string }>("POST", "/api/files", fd)).id;
        }
        return api("POST", `/api/activities/${activityId}/submission`, { title, text: text || null, links: links.filter((l) => l.url), fileId });
      }, { success: existing ? "Submission updated" : "Submitted! You can edit until the deadline." });
    }}>
      <p className="font-semibold">{existing ? "Update your submission" : "Submit your entry"}</p>
      <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} /></Field>
      <Field label="Written response (optional)"><Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} /></Field>
      <div className="space-y-2">
        <span className="text-sm font-medium">Links</span>
        {links.map((l, i) => (
          <div key={i} className="flex gap-2">
            <select value={l.kind} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, kind: e.target.value } : x)))} className="h-10 rounded-xl border border-line bg-surface px-2 text-sm">
              <option value="GITHUB">GitHub</option><option value="VIDEO">Video</option><option value="SLIDES">Slides</option><option value="URL">Project URL</option>
            </select>
            <Input type="url" placeholder="https://" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
          </div>
        ))}
        {links.length < 6 && <button type="button" className="text-sm text-brand-400" onClick={() => setLinks([...links, { kind: "URL", url: "" }])}>Add another link</button>}
      </div>
      <Field label="File (PDF, PPTX, DOCX, ZIP, image — max 10 MB)"><input type="file" accept=".pdf,.pptx,.ppt,.docx,.zip,.png,.jpg,.jpeg,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" /></Field>
      <Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{existing ? "Save changes" : "Submit"}</Button>
    </form>
  );
}

function FeedbackPanel({ activityId, existing }: { activityId: string; existing: Props["feedback"] }) {
  const { busy, run } = useAction();
  const [rating, setRating] = React.useState(existing?.rating ?? 0);
  const [comment, setComment] = React.useState(existing?.comment ?? "");
  return (
    <form className="rounded-2xl border border-line p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => api("POST", `/api/activities/${activityId}/feedback`, { rating, comment }), { success: "Thanks for the feedback!" }); }}>
      <p className="font-semibold">{existing ? "Your feedback" : "How was it?"}</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)}>
            <Star className={cn("h-7 w-7", n <= rating ? "fill-amber-400 text-amber-400" : "text-muted")} />
          </button>
        ))}
      </div>
      <Textarea placeholder="What worked? What should we change?" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
      <Button size="sm" disabled={busy || !rating}>Send feedback</Button>
    </form>
  );
}
