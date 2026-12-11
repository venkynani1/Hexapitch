"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { useAction, ActionButton } from "@/components/client";
import { AVATAR_EMOJI, HexAvatar } from "@/components/hex";
import { cn } from "@/lib/utils";

type Squad = { interests: string[]; games: string[]; skills: string[]; availability: string; lookingForTeam: boolean; note: string };
type Init = { displayName: string; bio: string; avatar: { emoji: string; color: string; accessory?: string }; showOnLeaderboard: boolean; profileTheme: string | null; notificationPrefs: { emailRecreational?: boolean }; squad: Squad | null };
const COLORS = ["#7c3aed", "#06b6d4", "#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#9333ea", "#db2777"];
const csv = (a: string[]) => a.join(", ");
const parse = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8);

export function ProfileForm({ initial, themes, accessories }: { initial: Init; themes: { id: string; name: string }[]; accessories: string[] }) {
  const { busy, run } = useAction();
  const [f, setF] = React.useState(initial);
  const [sq, setSq] = React.useState(initial.squad ?? { interests: [], games: [], skills: [], availability: "", lookingForTeam: false, note: "" });
  const [sqText, setSqText] = React.useState({ interests: csv(sq.interests), games: csv(sq.games), skills: csv(sq.skills) });
  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      run(() => api("PATCH", "/api/me/profile", { displayName: f.displayName, bio: f.bio, avatar: f.avatar, showOnLeaderboard: f.showOnLeaderboard, profileTheme: f.profileTheme, notificationPrefs: { emailRecreational: f.notificationPrefs.emailRecreational !== false }, squad: { ...sq, interests: parse(sqText.interests), games: parse(sqText.games), skills: parse(sqText.skills) } }), { success: "Profile saved" });
    }}>
      <div className="flex items-center gap-4">
        <HexAvatar avatar={f.avatar} name={f.displayName || "?"} size={80} />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">{AVATAR_EMOJI.map((e) => <button type="button" key={e} onClick={() => setF({ ...f, avatar: { ...f.avatar, emoji: e } })} className={cn("hex grid h-9 w-9 place-items-center text-lg bg-surface2", f.avatar.emoji === e && "ring-2 ring-cyan-400")}>{e}</button>)}</div>
          <div className="flex gap-1.5">{COLORS.map((c) => <button type="button" key={c} aria-label={c} onClick={() => setF({ ...f, avatar: { ...f.avatar, color: c } })} className={cn("h-6 w-6 rounded-full border-2", f.avatar.color === c ? "border-fg" : "border-transparent")} style={{ background: c }} />)}</div>
        </div>
      </div>
      {accessories.length > 0 && (
        <Field label="Accessory"><div className="flex gap-2"><button type="button" onClick={() => setF({ ...f, avatar: { ...f.avatar, accessory: undefined } })} className={cn("rounded-lg border px-3 py-1 text-sm", !f.avatar.accessory ? "border-brand-500" : "border-line")}>None</button>{accessories.map((a) => <button type="button" key={a} onClick={() => setF({ ...f, avatar: { ...f.avatar, accessory: a } })} className={cn("rounded-lg border px-3 py-1 text-lg", f.avatar.accessory === a ? "border-brand-500" : "border-line")}>{a}</button>)}</div></Field>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Display name"><Input value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value.replace(/[^\w.-]/g, "").slice(0, 20) })} /></Field>
        {themes.length > 0 && <Field label="Profile theme"><select className="w-full h-10 rounded-xl border border-line bg-surface px-3 text-sm" value={f.profileTheme ?? ""} onChange={(e) => setF({ ...f, profileTheme: e.target.value || null })}><option value="">Default</option>{themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>}
      </div>
      <Field label="Bio" hint="Up to 280 characters. Don't include contact details."><Textarea value={f.bio} maxLength={280} onChange={(e) => setF({ ...f, bio: e.target.value })} rows={3} /></Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium mb-1">Preferences</legend>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={f.showOnLeaderboard} onChange={(e) => setF({ ...f, showOnLeaderboard: e.target.checked })} />Show me on leaderboards</label>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={f.notificationPrefs.emailRecreational !== false} onChange={(e) => setF({ ...f, notificationPrefs: { emailRecreational: e.target.checked } })} />Email me about activities and announcements (official onboarding emails always arrive)</label>
      </fieldset>
      <fieldset className="rounded-2xl border border-line p-4 space-y-3">
        <legend className="px-1 text-sm font-medium">Find My Squad profile</legend>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={sq.lookingForTeam} onChange={(e) => setSq({ ...sq, lookingForTeam: e.target.checked })} />I'm open to joining teams</label>
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Interests"><Input value={sqText.interests} onChange={(e) => setSqText({ ...sqText, interests: e.target.value })} placeholder="AI, Design" /></Field>
          <Field label="Favourite games"><Input value={sqText.games} onChange={(e) => setSqText({ ...sqText, games: e.target.value })} placeholder="Trivia Clash" /></Field>
          <Field label="Skills"><Input value={sqText.skills} onChange={(e) => setSqText({ ...sqText, skills: e.target.value })} placeholder="Python, Figma" /></Field>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Availability"><Input value={sq.availability} onChange={(e) => setSq({ ...sq, availability: e.target.value })} placeholder="Weekday evenings" /></Field>
          <Field label="Note to teammates"><Input value={sq.note} onChange={(e) => setSq({ ...sq, note: e.target.value })} maxLength={200} /></Field>
        </div>
      </fieldset>
      <Button disabled={busy}>Save profile</Button>
    </form>
  );
}

export function PrivacyPanel({ requested, consentText }: { requested: boolean; consentText: string }) {
  return (
    <div className="space-y-3 text-sm">
      <details><summary className="cursor-pointer text-brand-400">Read the privacy notice</summary><p className="mt-2 text-muted">{consentText}</p></details>
      <a href="/api/me/export" className="block text-brand-400 hover:underline">Download my data (JSON)</a>
      {requested ? <p className="text-muted">Deletion requested. The engagement team will process it and confirm by email.</p> : <ActionButton url="/api/me/delete-request" variant="secondary" size="sm" confirm="Request deletion of your HexaVerse data? This won't affect your offer." success="Deletion request sent">Request data deletion</ActionButton>}
      <a href="/change-password" className="block text-brand-400 hover:underline">Change password</a>
    </div>
  );
}
