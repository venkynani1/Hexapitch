"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select } from "@/components/ui";
import { useAction, ActionButton } from "@/components/client";

type Opt = { id: string; name: string };
type Init = Record<string, string | boolean>;

export function CandidateEditor({ id, initial, options, canEdit, canStatus, labels }: { id: string; initial: Init; options: { batches: Opt[]; colleges: Opt[]; tracks: Opt[]; houses: Opt[] }; canEdit: boolean; canStatus: boolean; labels: Record<string, string> }) {
  const [v, setV] = React.useState(initial);
  const { busy, run } = useAction();
  const s = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const sel = (k: string, label: string, opts: Opt[]) => <Field label={label}><Select value={String(v[k])} onChange={s(k)} disabled={!canEdit}><option value="">—</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>;
  return (
    <form className="grid gap-4 md:grid-cols-3" onSubmit={(e) => { e.preventDefault(); run(() => api("PATCH", `/api/admin/candidates/${id}`, v), { success: "Saved" }); }}>
      <Field label="Name"><Input value={String(v.name)} onChange={s("name")} disabled={!canEdit} /></Field>
      <Field label="Candidate ID"><Input value={String(v.candidateCode)} onChange={s("candidateCode")} disabled={!canEdit} /></Field>
      <Field label="Graduation year"><Input value={String(v.graduationYear)} onChange={s("graduationYear")} disabled={!canEdit} /></Field>
      {sel("batchId", "Batch", options.batches)}{sel("collegeId", "College", options.colleges)}{sel("trackId", "Track", options.tracks)}{sel("houseId", "House", options.houses)}
      <Field label="Location"><Input value={String(v.location)} onChange={s("location")} disabled={!canEdit} /></Field>
      <Field label="Offer category"><Input value={String(v.offerCategory)} onChange={s("offerCategory")} disabled={!canEdit} /></Field>
      <Field label="Official onboarding status" hint={canStatus ? "Only change after official confirmation" : "You can't change official status"}><Select value={String(v.onboardingStatus)} onChange={s("onboardingStatus")} disabled={!canStatus}>{Object.entries(labels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
      <Field label="Onboarding date"><Input type="date" value={String(v.expectedOnboardingDate)} onChange={s("expectedOnboardingDate")} disabled={!canStatus} /></Field>
      <label className="flex items-center gap-2 text-sm md:pt-7"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={!!v.onboardingDateConfirmed} disabled={!canStatus} onChange={(e) => setV({ ...v, onboardingDateConfirmed: e.target.checked })} />Date officially confirmed (shown to candidate)</label>
      <Field label="Tags" className="md:col-span-3" hint="Comma separated"><Input value={String(v.tags)} onChange={s("tags")} disabled={!canEdit} /></Field>
      {(canEdit || canStatus) && <div className="md:col-span-3"><Button disabled={busy}>Save</Button></div>}
    </form>
  );
}

export function AccountActions({ id, status, isSuper }: { id: string; status: string; isSuper: boolean }) {
  const a = (action: string, label: string, opts: { confirm?: string; variant?: "secondary" | "danger" } = {}) =>
    <ActionButton url={`/api/admin/candidates/${id}/actions`} body={{ action }} variant={opts.variant ?? "secondary"} size="sm" confirm={opts.confirm} success={`${label}: done`}>{label}</ActionButton>;
  return (
    <div className="flex flex-wrap gap-2">
      {status === "INVITED" && a("resend", "Resend invitation")}
      {status === "ACTIVE" && a("reset_password", "Send password reset")}
      {a("revoke_sessions", "Revoke sessions")}
      {status !== "DISABLED" ? a("deactivate", "Deactivate", { confirm: "Deactivate this account? The candidate will be signed out." }) : a("activate", "Reactivate")}
      <a href={`/api/admin/candidates/${id}/actions?export=1`} className="inline-flex h-8 items-center rounded-lg border border-line bg-surface2 px-3 text-sm font-semibold">Export data</a>
      {isSuper && a("anonymise", "Anonymise data", { confirm: "Permanently remove this candidate's personal data? This can't be undone.", variant: "danger" })}
    </div>
  );
}

export function AdjustPanel({ id, achievements }: { id: string; achievements: Opt[] }) {
  const [xp, setXp] = React.useState("");
  const [coins, setCoins] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [ach, setAch] = React.useState("");
  const { busy, run } = useAction();
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2"><Input type="number" placeholder="± XP" value={xp} onChange={(e) => setXp(e.target.value)} /><Input type="number" placeholder="± coins" value={coins} onChange={(e) => setCoins(e.target.value)} /></div>
      <Input placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button size="sm" disabled={busy || !reason || (!xp && !coins)} onClick={() => run(() => api("POST", `/api/admin/candidates/${id}/actions`, { action: "adjust", xp: Number(xp) || 0, coins: Number(coins) || 0, reason }), { success: "Adjusted" }).then(() => { setXp(""); setCoins(""); setReason(""); })}>Apply adjustment</Button>
      <div className="flex gap-2 pt-2 border-t border-line"><Select value={ach} onChange={(e) => setAch(e.target.value)}><option value="">Award achievement…</option>{achievements.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select><Button size="sm" variant="secondary" disabled={!ach || busy} onClick={() => run(() => api("POST", `/api/admin/candidates/${id}/actions`, { action: "award", achievementId: ach }), { success: "Awarded" })}>Award</Button></div>
    </div>
  );
}
