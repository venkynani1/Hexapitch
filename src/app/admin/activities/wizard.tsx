"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Users, Zap, CalendarClock } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { MultiSelect, useToast } from "@/components/client";
import { cn } from "@/lib/utils";
import type { ActivityFormOptions } from "@/lib/activity-form-data";

type Meta = Record<string, { label: string; group: string; submission?: boolean }>;
export type ActivityValues = Record<string, unknown>;

const STEPS = ["Type", "Details", "Audience", "Participation", "Schedule", "Scoring & rewards", "Hosts & evaluators", "Preview", "Publish"];
const toLocal = (v: unknown) => { if (!v) return ""; const d = new Date(String(v)); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export const DEFAULTS: ActivityValues = {
  type: "", title: "", summary: "", description: "", instructions: "", coverImage: "", bannerImage: "", attachments: [],
  audience: { batchIds: [], collegeIds: [], trackIds: [], groupIds: [], houseIds: [] }, inviteOnly: false, invitedEmails: "",
  participation: "INDIVIDUAL", minTeamSize: 2, maxTeamSize: 4, maxParticipants: "", waitlistEnabled: true, registrationRequired: true, prerequisiteIds: [], optional: true,
  registrationOpensAt: "", registrationDeadline: "", startAt: "", endAt: "", reminderHours: [24, 1], recurrence: null,
  scoringMode: "AUTO", participationXp: 20, winnerXp: 50, participationCoins: 5, winnerCoins: 25, winnersCount: 3, achievementId: "", certificateEnabled: false, feedbackEnabled: true,
  quizId: "", gameId: "", rubricId: "", seasonId: "", meetingUrl: "", externalUrl: "", hostIds: [], evaluatorIds: [],
};

export function ActivityWizard({ meta, options, initial, id, status }: { meta: Meta; options: ActivityFormOptions; initial?: ActivityValues; id?: string; status?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = React.useState(initial ? 1 : 0);
  const [v, setV] = React.useState<ActivityValues>(() => ({ ...DEFAULTS, ...initial, ...Object.fromEntries(["registrationOpensAt", "registrationDeadline", "startAt", "endAt"].map((k) => [k, toLocal(initial?.[k])])) }));
  const [busy, setBusy] = React.useState(false);
  const set = (k: string, val: unknown) => setV((x) => ({ ...x, [k]: val }));
  const aud = v.audience as Record<string, string[]>;
  const setAud = (k: string, val: string[]) => set("audience", { ...aud, [k]: val });
  const t = String(v.type);
  const m = meta[t];
  const needsQuiz = t === "LIVE_QUIZ" || t === "SELF_PACED_QUIZ";
  const needsGame = t === "MULTIPLAYER_GAME" || t === "EXTERNAL_GAME";

  const problems = (s: number): string | null => {
    if (s === 0 && !t) return "Pick an activity type";
    if (s === 1 && (String(v.title).length < 3 || String(v.description).length < 10)) return "Add a title (3+ characters) and a description (10+ characters)";
    if (s === 3 && v.participation === "TEAM" && Number(v.minTeamSize) > Number(v.maxTeamSize)) return "Minimum team size can't exceed maximum";
    if (s === 4 && v.startAt && v.endAt && new Date(String(v.endAt)) <= new Date(String(v.startAt))) return "End time must be after start time";
    if (s === 5 && needsQuiz && !v.quizId) return "Choose a quiz";
    if (s === 5 && needsGame && !v.gameId) return "Choose a game";
    return null;
  };

  async function save(publish?: string, asTemplate = false) {
    for (let s = 0; s < 6; s++) { const p = problems(s); if (p) { setStep(s); toast(p, "err"); return; } }
    setBusy(true);
    try {
      let invitedUserIds: string[] | undefined;
      if (v.inviteOnly) {
        const emails = String(v.invitedEmails).split(/[\s,;]+/).filter(Boolean);
        const r = await api<{ ids: string[]; missing: string[] }>("POST", "/api/admin/candidates/resolve", { emails });
        if (r.missing.length) toast(`${r.missing.length} emails didn't match a candidate and were skipped`, "err");
        invitedUserIds = r.ids;
      }
      const iso = (k: string) => (v[k] ? new Date(String(v[k])).toISOString() : null);
      const payload = {
        ...v, invitedEmails: undefined, invitedUserIds,
        registrationOpensAt: iso("registrationOpensAt"), registrationDeadline: iso("registrationDeadline"), startAt: iso("startAt"), endAt: iso("endAt"),
        maxParticipants: v.maxParticipants === "" ? null : Number(v.maxParticipants),
        minTeamSize: v.participation === "TEAM" ? Number(v.minTeamSize) : null, maxTeamSize: v.participation === "TEAM" ? Number(v.maxTeamSize) : null,
        quizId: v.quizId || null, gameId: v.gameId || null, rubricId: v.rubricId || null, seasonId: v.seasonId || null, achievementId: v.achievementId || null,
        coverImage: v.coverImage || null, bannerImage: v.bannerImage || null, isTemplate: asTemplate, templateName: asTemplate ? v.title : null,
        attachments: (v.attachments as { label: string; url: string }[]).filter((a) => a.label && a.url),
      };
      const a = id ? await api<{ id: string }>("PATCH", `/api/admin/activities/${id}`, payload) : await api<{ id: string }>("POST", "/api/admin/activities", payload);
      if (publish) await api("POST", `/api/admin/activities/${a.id}/status`, { to: publish });
      toast(asTemplate ? "Saved as template" : publish ? "Published" : "Saved");
      router.push(asTemplate ? "/admin/activities?tab=templates" : `/admin/activities/${a.id}`);
      router.refresh();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  }

  const groups = [...new Set(Object.values(meta).map((x) => x.group))];
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <ol className="flex lg:flex-col gap-1 overflow-x-auto scrollbar-none lg:sticky lg:top-20 self-start">
        {STEPS.map((s, i) => (
          <li key={s}><button onClick={() => (i === 0 || t) && setStep(i)} className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm whitespace-nowrap", i === step ? "bg-brand-500/15 font-medium" : "text-muted hover:bg-surface2")}>
            <span className={cn("grid h-6 w-6 place-items-center rounded-full text-xs", i < step ? "bg-brand-500 text-white" : i === step ? "border-2 border-brand-500" : "border border-line")}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>{s}
          </button></li>
        ))}
      </ol>
      <Card className="p-5 md:p-6">
        <h2 className="font-display text-xl font-semibold mb-5">{STEPS[step]}</h2>

        {step === 0 && groups.map((g) => (
          <div key={g} className="mb-5"><p className="text-sm font-medium text-muted mb-2">{g}</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {Object.entries(meta).filter(([, x]) => x.group === g).map(([k, x]) => (
                <button key={k} onClick={() => { set("type", k); setStep(1); }} className={cn("rounded-xl border p-3 text-left text-sm", t === k ? "border-brand-500 bg-brand-500/10" : "border-line hover:border-brand-500/50")}>{x.label}{x.submission && <span className="block text-xs text-muted">Takes submissions</span>}</button>
              ))}
            </div>
          </div>
        ))}

        {step === 1 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Title" className="md:col-span-2"><Input value={String(v.title)} onChange={(e) => set("title", e.target.value)} maxLength={120} /></Field>
            <Field label="Short summary" className="md:col-span-2" hint="One line shown on cards"><Input value={String(v.summary)} onChange={(e) => set("summary", e.target.value)} maxLength={200} /></Field>
            <Field label="Description" className="md:col-span-2"><Textarea rows={6} value={String(v.description)} onChange={(e) => set("description", e.target.value)} /></Field>
            <Field label="Instructions" className="md:col-span-2"><Textarea rows={4} value={String(v.instructions)} onChange={(e) => set("instructions", e.target.value)} /></Field>
            <Field label="Cover image URL" hint="Optional — a branded gradient is used otherwise"><Input value={String(v.coverImage)} onChange={(e) => set("coverImage", e.target.value)} /></Field>
            <Field label="Promotional banner URL"><Input value={String(v.bannerImage)} onChange={(e) => set("bannerImage", e.target.value)} /></Field>
            <div className="md:col-span-2 space-y-2"><span className="text-sm font-medium">Attachments</span>
              {(v.attachments as { label: string; url: string }[]).map((a, i) => <div key={i} className="flex gap-2"><Input placeholder="Label" value={a.label} onChange={(e) => set("attachments", (v.attachments as { label: string; url: string }[]).map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /><Input placeholder="https://" value={a.url} onChange={(e) => set("attachments", (v.attachments as { label: string; url: string }[]).map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} /></div>)}
              <Button type="button" size="sm" variant="secondary" onClick={() => set("attachments", [...(v.attachments as unknown[]), { label: "", url: "" }])}>Add attachment</Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-muted">Leave everything empty to target all active candidates. Filters combine (a candidate must match every non-empty filter).</p>
            <Field label="Batches"><MultiSelect options={options.batches} value={aud.batchIds ?? []} onChange={(x) => setAud("batchIds", x)} /></Field>
            <Field label="Colleges"><MultiSelect options={options.colleges} value={aud.collegeIds ?? []} onChange={(x) => setAud("collegeIds", x)} /></Field>
            <Field label="Technology tracks"><MultiSelect options={options.tracks} value={aud.trackIds ?? []} onChange={(x) => setAud("trackIds", x)} /></Field>
            <Field label="Houses"><MultiSelect options={options.houses} value={aud.houseIds ?? []} onChange={(x) => setAud("houseIds", x)} /></Field>
            <Field label="Candidate groups"><MultiSelect options={options.groups} value={aud.groupIds ?? []} onChange={(x) => setAud("groupIds", x)} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.inviteOnly} onChange={(e) => set("inviteOnly", e.target.checked)} />Invitation-only (only listed candidates can see it)</label>
            {!!v.inviteOnly && <Field label="Invited candidate emails" hint="One per line or comma separated"><Textarea rows={4} value={String(v.invitedEmails)} onChange={(e) => set("invitedEmails", e.target.value)} /></Field>}
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Participation"><Select value={String(v.participation)} onChange={(e) => set("participation", e.target.value)}><option value="INDIVIDUAL">Individual</option><option value="TEAM">Teams</option></Select></Field>
            {v.participation === "TEAM" && <div className="grid grid-cols-2 gap-3"><Field label="Min team size"><Input type="number" min={1} value={String(v.minTeamSize)} onChange={(e) => set("minTeamSize", e.target.value)} /></Field><Field label="Max team size"><Input type="number" min={1} value={String(v.maxTeamSize)} onChange={(e) => set("maxTeamSize", e.target.value)} /></Field></div>}
            <Field label="Maximum participants" hint="Leave empty for unlimited"><Input type="number" min={1} value={String(v.maxParticipants)} onChange={(e) => set("maxParticipants", e.target.value)} /></Field>
            <div className="space-y-2 md:pt-7">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.registrationRequired} onChange={(e) => set("registrationRequired", e.target.checked)} />Registration required</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.waitlistEnabled} onChange={(e) => set("waitlistEnabled", e.target.checked)} />Waitlist when full</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.optional} onChange={(e) => set("optional", e.target.checked)} />Optional participation</label>
            </div>
            <Field label="Prerequisites" className="md:col-span-2" hint="Candidates must have taken part in these first"><MultiSelect options={options.activities.filter((a) => a.id !== id)} value={v.prerequisiteIds as string[]} onChange={(x) => set("prerequisiteIds", x)} placeholder="No earlier activities yet" /></Field>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Registration opens"><Input type="datetime-local" value={String(v.registrationOpensAt)} onChange={(e) => set("registrationOpensAt", e.target.value)} /></Field>
            <Field label="Registration deadline"><Input type="datetime-local" value={String(v.registrationDeadline)} onChange={(e) => set("registrationDeadline", e.target.value)} /></Field>
            <Field label="Starts"><Input type="datetime-local" value={String(v.startAt)} onChange={(e) => set("startAt", e.target.value)} /></Field>
            <Field label="Ends"><Input type="datetime-local" value={String(v.endAt)} onChange={(e) => set("endAt", e.target.value)} /></Field>
            <Field label="Reminders (hours before start)" hint="e.g. 24, 1"><Input value={(v.reminderHours as number[]).join(", ")} onChange={(e) => set("reminderHours", e.target.value.split(",").map((x) => Number(x.trim())).filter((n) => n > 0 && n <= 168))} /></Field>
            {!id && <Field label="Repeat"><div className="flex gap-2"><Select value={(v.recurrence as { every: string } | null)?.every ?? ""} onChange={(e) => set("recurrence", e.target.value ? { every: e.target.value, count: (v.recurrence as { count: number } | null)?.count ?? 4 } : null)}><option value="">Doesn't repeat</option><option value="DAY">Daily</option><option value="WEEK">Weekly</option><option value="MONTH">Monthly</option></Select>{!!v.recurrence && <Input type="number" min={2} max={12} className="w-24" value={(v.recurrence as { count: number }).count} onChange={(e) => set("recurrence", { ...(v.recurrence as object), count: Number(e.target.value) })} aria-label="Occurrences" />}</div></Field>}
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-4 md:grid-cols-2">
            {needsQuiz && <Field label="Quiz"><Select value={String(v.quizId)} onChange={(e) => set("quizId", e.target.value)}><option value="">Choose…</option>{options.quizzes.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>}
            {(needsGame || t === "TEAM_CHALLENGE" || t === "CUSTOM") && <Field label="Game"><Select value={String(v.gameId)} onChange={(e) => set("gameId", e.target.value)}><option value="">{needsGame ? "Choose…" : "None"}</option>{options.games.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>}
            {m?.submission && <Field label="Evaluation rubric"><Select value={String(v.rubricId)} onChange={(e) => set("rubricId", e.target.value)}><option value="">None</option>{options.rubrics.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>}
            <Field label="Scoring"><Select value={String(v.scoringMode)} onChange={(e) => set("scoringMode", e.target.value)}><option value="AUTO">Automatic (quiz/game results)</option><option value="MANUAL">Manual / evaluator scores</option></Select></Field>
            <Field label="Meeting link (webinars, workshops)"><Input value={String(v.meetingUrl)} onChange={(e) => set("meetingUrl", e.target.value)} placeholder="https://" /></Field>
            <Field label="External resource link"><Input value={String(v.externalUrl)} onChange={(e) => set("externalUrl", e.target.value)} placeholder="https://" /></Field>
            <Field label="XP for taking part"><Input type="number" min={0} value={String(v.participationXp)} onChange={(e) => set("participationXp", e.target.value)} /></Field>
            <Field label="Bonus XP for winners"><Input type="number" min={0} value={String(v.winnerXp)} onChange={(e) => set("winnerXp", e.target.value)} /></Field>
            <Field label="HexaCoins for taking part"><Input type="number" min={0} value={String(v.participationCoins)} onChange={(e) => set("participationCoins", e.target.value)} /></Field>
            <Field label="Bonus HexaCoins for winners"><Input type="number" min={0} value={String(v.winnerCoins)} onChange={(e) => set("winnerCoins", e.target.value)} /></Field>
            <Field label="Number of winners"><Input type="number" min={0} value={String(v.winnersCount)} onChange={(e) => set("winnersCount", e.target.value)} /></Field>
            <Field label="Winner achievement badge"><Select value={String(v.achievementId)} onChange={(e) => set("achievementId", e.target.value)}><option value="">None</option>{options.achievements.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>
            <Field label="Season"><Select value={String(v.seasonId)} onChange={(e) => set("seasonId", e.target.value)}><option value="">None</option>{options.seasons.map((q) => <option key={q.id} value={q.id}>{q.name}</option>)}</Select></Field>
            <div className="space-y-2 md:pt-7">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.certificateEnabled} onChange={(e) => set("certificateEnabled", e.target.checked)} />Issue participation certificates</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.feedbackEnabled} onChange={(e) => set("feedbackEnabled", e.target.checked)} />Collect feedback</label>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <Field label="Hosts" hint="Hosts can run live sessions, manage participants and results for this activity only"><MultiSelect options={options.hosts} value={v.hostIds as string[]} onChange={(x) => set("hostIds", x)} /></Field>
            <Field label="Evaluators" hint="Evaluators see and score submissions for this activity only"><MultiSelect options={options.evaluators} value={v.evaluatorIds as string[]} onChange={(x) => set("evaluatorIds", x)} /></Field>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <p className="text-sm text-muted">This is how the activity card appears to candidates.</p>
            <div className="max-w-sm overflow-hidden rounded-2xl border border-line">
              <div className="h-28 bg-gradient-to-br from-brand-600 to-cyan-500" style={v.coverImage ? { backgroundImage: `url(${v.coverImage})`, backgroundSize: "cover" } : undefined} />
              <div className="p-4 space-y-2"><p className="text-xs text-muted">{m?.label}{v.participation === "TEAM" && <> / <Users className="inline h-3 w-3" /> Teams</>}</p><p className="font-display font-semibold">{String(v.title) || "Untitled"}</p><p className="text-sm text-muted">{String(v.summary)}</p>
                <p className="flex flex-wrap gap-3 text-xs"><span className="inline-flex items-center gap-1 text-muted"><CalendarClock className="h-3.5 w-3.5" />{v.startAt ? new Date(String(v.startAt)).toLocaleString("en-IN") : "No date"}</span><span className="inline-flex items-center gap-1 text-cyan-500"><Zap className="h-3.5 w-3.5" />up to {Number(v.participationXp) + Number(v.winnerXp)} XP</span></p></div>
            </div>
            <dl className="grid gap-2 text-sm md:grid-cols-2">
              {[["Audience", Object.values(aud).flat().length ? `${Object.values(aud).flat().length} filters` : v.inviteOnly ? "Invitation only" : "All active candidates"], ["Capacity", v.maxParticipants ? `${v.maxParticipants}${v.waitlistEnabled ? " + waitlist" : ""}` : "Unlimited"], ["Hosts", (v.hostIds as string[]).length], ["Evaluators", (v.evaluatorIds as string[]).length]].map(([k, val]) => <div key={String(k)} className="flex justify-between rounded-lg bg-surface2 px-3 py-2"><dt className="text-muted">{k}</dt><dd>{String(val)}</dd></div>)}
            </dl>
            {[0, 1, 3, 4, 5].map((s) => problems(s)).filter(Boolean).map((p) => <p key={p} className="text-sm text-rose-500">{p}</p>)}
          </div>
        )}

        {step === 8 && (
          <div className="space-y-4">
            <p className="text-sm text-muted">Choose how to save. Drafts are only visible to admins. Scheduled activities open registration automatically at the time you set{v.registrationOpensAt ? "" : " (set a registration-open time in Schedule)"}.</p>
            <div className="grid gap-3 md:grid-cols-2">
              <Button variant="secondary" size="lg" disabled={busy} onClick={() => save()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save as draft</Button>
              {(!status || ["DRAFT", "SCHEDULED"].includes(status)) && <Button variant="secondary" size="lg" disabled={busy || !v.registrationOpensAt} onClick={() => save("SCHEDULED")}>Schedule</Button>}
              {(!status || ["DRAFT", "SCHEDULED", "REGISTRATION_CLOSED"].includes(status)) && <Button size="lg" disabled={busy} onClick={() => save("REGISTRATION_OPEN")}>Publish and open registration</Button>}
              {(!status || ["DRAFT", "SCHEDULED", "REGISTRATION_OPEN", "REGISTRATION_CLOSED"].includes(status)) && <Button variant="danger" size="lg" disabled={busy} onClick={() => confirm("Publish and go live right now?") && save("LIVE")}>Publish as live now</Button>}
              {!id && <Button variant="ghost" size="lg" disabled={busy} onClick={() => save(undefined, true)}>Save as reusable template</Button>}
            </div>
            {status && <Badge>Current status: {status.replace(/_/g, " ").toLowerCase()}</Badge>}
          </div>
        )}

        {step > 0 && (
          <div className="mt-6 flex justify-between border-t border-line pt-4">
            <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button>
            {step < 8 && <Button onClick={() => { const p = problems(step); if (p) toast(p, "err"); else setStep(step + 1); }}>Continue</Button>}
          </div>
        )}
      </Card>
    </div>
  );
}
