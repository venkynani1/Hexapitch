"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { MultiSelect, useAction } from "@/components/client";

type Opt = { id: string; name: string };
export function Composer({ canOfficial, segments, options, initialSegment }: { canOfficial: boolean; segments: Record<string, string>; options: { batches: Opt[]; colleges: Opt[]; tracks: Opt[]; houses: Opt[]; groups: Opt[] }; initialSegment?: string }) {
  const [v, setV] = React.useState({ title: "", body: "", category: "RECREATIONAL", inApp: true, email: false, scheduledAt: "" });
  const [aud, setAud] = React.useState<Record<string, string[]>>({ batchIds: [], collegeIds: [], trackIds: [], houseIds: [], groupIds: [] });
  const [segment, setSegment] = React.useState(initialSegment ?? "");
  const [count, setCount] = React.useState<number | null>(null);
  const { busy, run } = useAction();
  const audience = { ...aud, ...(segment ? { segment } : {}) };
  React.useEffect(() => {
    const t = setTimeout(() => api<{ recipients: number }>("POST", "/api/admin/announcements/preview", { audience }).then((r) => setCount(r.recipients)).catch(() => setCount(null)), 300);
    return () => clearTimeout(t);
  }, [JSON.stringify(audience)]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = (sendNow: boolean) => run(() => api("POST", "/api/admin/announcements", { title: v.title, body: v.body, category: v.category, channels: [v.inApp && "IN_APP", v.email && "EMAIL"].filter(Boolean), audience, scheduledAt: v.scheduledAt ? new Date(v.scheduledAt).toISOString() : null, sendNow }), { success: sendNow ? "Sent" : v.scheduledAt ? "Scheduled" : "Saved as draft" }).then((r) => { if (r) setV({ ...v, title: "", body: "" }); });
  return (
    <div className="space-y-3">
      <Field label="Category" hint={v.category === "OFFICIAL" ? "Official onboarding communications always reach candidates, regardless of their notification preferences." : "Recreational — candidates can opt out of these emails."}>
        <Select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}><option value="RECREATIONAL">Recreational announcement</option>{canOfficial && <option value="OFFICIAL">Official onboarding communication</option>}</Select>
      </Field>
      <Field label="Title"><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
      <Field label="Message" hint="Personalised with the candidate's first name in emails"><Textarea rows={5} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></Field>
      <div className="flex gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500" checked={v.inApp} onChange={(e) => setV({ ...v, inApp: e.target.checked })} />In-app</label><label className="flex items-center gap-2"><input type="checkbox" className="accent-brand-500" checked={v.email} onChange={(e) => setV({ ...v, email: e.target.checked })} />Email</label></div>
      <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-medium">Audience: {count == null ? "…" : `${count} recipients`}</summary>
        <div className="mt-3 space-y-3">
          <Field label="Engagement segment"><Select value={segment} onChange={(e) => setSegment(e.target.value)}><option value="">All candidates</option>{Object.entries(segments).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
          {([["batchIds", "Batches", options.batches], ["collegeIds", "Colleges", options.colleges], ["trackIds", "Tracks", options.tracks], ["houseIds", "Houses", options.houses], ["groupIds", "Groups", options.groups]] as const).map(([k, label, opts]) => <Field key={k} label={label}><MultiSelect options={opts} value={aud[k]} onChange={(x) => setAud({ ...aud, [k]: x })} /></Field>)}
        </div>
      </details>
      <Field label="Schedule for later (optional)"><Input type="datetime-local" value={v.scheduledAt} onChange={(e) => setV({ ...v, scheduledAt: e.target.value })} /></Field>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || v.title.length < 3 || v.body.length < 5 || (!v.inApp && !v.email) || !count} onClick={() => confirm(`Send to ${count} candidates now?`) && submit(true)}>Send now</Button>
        <Button variant="secondary" disabled={busy || v.title.length < 3 || v.body.length < 5} onClick={() => submit(false)}>{v.scheduledAt ? "Schedule" : "Save draft"}</Button>
      </div>
    </div>
  );
}
