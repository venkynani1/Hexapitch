"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button, Card, CardHeader, Input, StatusBadge, Table, Td, Th, Textarea } from "@/components/ui";
import { ActionButton, useAction } from "@/components/client";

const NEXT: Record<string, { to: string; label: string; variant?: "primary" | "secondary" | "danger"; confirm?: string; manage?: boolean }[]> = {
  DRAFT: [{ to: "SCHEDULED", label: "Schedule", manage: true }, { to: "REGISTRATION_OPEN", label: "Open registration", manage: true }],
  SCHEDULED: [{ to: "REGISTRATION_OPEN", label: "Open registration now", manage: true }, { to: "DRAFT", label: "Back to draft", variant: "secondary", manage: true }],
  REGISTRATION_OPEN: [{ to: "REGISTRATION_CLOSED", label: "Close registration", variant: "secondary", manage: true }, { to: "LIVE", label: "Go live", variant: "danger" }],
  REGISTRATION_CLOSED: [{ to: "LIVE", label: "Go live", variant: "danger" }, { to: "REGISTRATION_OPEN", label: "Reopen registration", variant: "secondary", manage: true }],
  LIVE: [{ to: "COMPLETED", label: "Mark completed", confirm: "End the activity? Candidates can no longer take part." }],
  COMPLETED: [{ to: "RESULTS_PUBLISHED", label: "Publish results & issue rewards", confirm: "Publish results? This ranks participants and issues XP, coins, badges and certificates.", manage: true }, { to: "LIVE", label: "Reopen", variant: "secondary" }],
  RESULTS_PUBLISHED: [{ to: "ARCHIVED", label: "Archive", variant: "secondary", manage: true }],
  ARCHIVED: [{ to: "DRAFT", label: "Restore to draft", variant: "secondary", manage: true }],
};

export function Lifecycle({ id, status, canManage }: { id: string; status: string; canManage: boolean }) {
  return <div className="flex flex-wrap gap-2">{(NEXT[status] ?? []).filter((n) => canManage || !n.manage).map((n) => <ActionButton key={n.to} url={`/api/admin/activities/${id}/status`} body={{ to: n.to }} variant={n.variant ?? "primary"} size="sm" confirm={n.confirm} success="Status updated">{n.label}</ActionButton>)}</div>;
}

type Row = { userId: string; name: string; display: string; college: string; house: string; team: string; status: string; attended: boolean; score: number | null; rank: number | null };

export function Participants({ activityId, rows, canScore }: { activityId: string; rows: Row[]; canScore: boolean }) {
  const [sel, setSel] = React.useState<string[]>([]);
  const [scores, setScores] = React.useState<Record<string, string>>({});
  const [emails, setEmails] = React.useState("");
  const { busy, run } = useAction();
  const [filter, setFilter] = React.useState("REGISTERED");
  const shown = rows.filter((r) => filter === "ALL" || r.status === filter);
  return (
    <Card>
      <CardHeader title="Participants" action={<select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-sm"><option value="REGISTERED">Registered</option><option value="WAITLISTED">Waitlisted</option><option value="CANCELLED">Cancelled</option><option value="ALL">All</option></select>} />
      <div className="px-5 pb-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={!sel.length || busy} onClick={() => run(() => api("POST", `/api/admin/activities/${activityId}/attendance`, { userIds: sel, attended: true }), { success: "Marked attended" })}>Mark attended</Button>
        <Button size="sm" variant="secondary" disabled={!sel.length || busy} onClick={() => run(() => api("POST", `/api/admin/activities/${activityId}/attendance`, { userIds: sel, attended: false }), { success: "Attendance cleared" })}>Clear attendance</Button>
        <Button size="sm" variant="ghost" disabled={!sel.length || busy} onClick={() => confirm(`Remove ${sel.length} participants?`) && run(() => api("POST", `/api/admin/activities/${activityId}/registrations`, { remove: sel }), { success: "Removed" })}>Remove</Button>
        {canScore && Object.keys(scores).length > 0 && <Button size="sm" disabled={busy} onClick={() => run(() => api("POST", `/api/admin/activities/${activityId}/scores`, { scores: Object.entries(scores).filter(([, s]) => s !== "").map(([userId, s]) => ({ userId, score: Number(s) })) }), { success: "Scores saved" }).then(() => setScores({}))}>Save {Object.keys(scores).length} scores</Button>}
        <ActionButton url={`/api/admin/activities/${activityId}/waitlist`} size="sm" variant="ghost" success="Waitlist processed">Promote waitlist</ActionButton>
      </div>
      <Table className="border-0 rounded-none max-h-[560px] overflow-y-auto">
        <thead><tr><Th className="w-8"><input type="checkbox" aria-label="Select all" className="accent-brand-500" checked={shown.length > 0 && sel.length === shown.length} onChange={() => setSel(sel.length === shown.length ? [] : shown.map((r) => r.userId))} /></Th><Th>Name</Th><Th>College</Th><Th>House</Th><Th>Team</Th><Th>Status</Th><Th>Attended</Th><Th>Score</Th><Th>Rank</Th></tr></thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.userId}>
              <Td><input type="checkbox" aria-label={`Select ${r.name}`} className="accent-brand-500" checked={sel.includes(r.userId)} onChange={() => setSel(sel.includes(r.userId) ? sel.filter((x) => x !== r.userId) : [...sel, r.userId])} /></Td>
              <Td><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.display}</p></Td><Td className="max-w-[160px] truncate">{r.college}</Td><Td>{r.house}</Td><Td>{r.team}</Td>
              <Td><StatusBadge status={r.status} /></Td><Td>{r.attended ? "✓" : ""}</Td>
              <Td>{canScore ? <Input className="h-8 w-20" type="number" value={scores[r.userId] ?? (r.score ?? "")} onChange={(e) => setScores({ ...scores, [r.userId]: e.target.value })} aria-label={`Score for ${r.name}`} /> : r.score ?? "—"}</Td>
              <Td>{r.rank ?? ""}</Td>
            </tr>
          ))}
          {!shown.length && <tr><Td colSpan={9} className="text-center text-muted py-8">No participants here yet.</Td></tr>}
        </tbody>
      </Table>
      <form className="flex gap-2 p-5 border-t border-line" onSubmit={(e) => { e.preventDefault(); run(() => api("POST", `/api/admin/activities/${activityId}/registrations`, { addEmails: emails.split(/[\s,;]+/).filter(Boolean) }), { success: "Added" }).then(() => setEmails("")); }}>
        <Input placeholder="Add candidates by email (comma separated)" value={emails} onChange={(e) => setEmails(e.target.value)} /><Button variant="secondary" disabled={!emails || busy}>Add</Button>
      </form>
    </Card>
  );
}

export function QuizLauncher({ activityId }: { activityId: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  return <Button disabled={busy} onClick={async () => { const s = await run(() => api<{ id: string }>("POST", `/api/admin/activities/${activityId}/quiz-session`), { refresh: false }); if (s) router.push(`/admin/live/quiz/${s.id}`); }}>Open lobby / host console</Button>;
}

export function GameResultsUpload({ activityId }: { activityId: string }) {
  const [text, setText] = React.useState("");
  const { busy, run } = useAction();
  return (
    <form className="space-y-2" onSubmit={async (e) => {
      e.preventDefault();
      const rows = text.split("\n").map((l) => l.split(/[,\t]/).map((x) => x.trim())).filter((r) => r[0] && r[1]).map((r) => ({ email: r[0], score: Number(r[1]), teamName: r[2] || undefined }));
      const r = await run(() => api<{ email: string; ok: boolean; error?: string }[]>("POST", `/api/admin/activities/${activityId}/game-results`, { rows }));
      if (r) { const bad = r.filter((x) => !x.ok); alert(`${r.length - bad.length} results recorded.${bad.length ? `\n${bad.length} failed:\n${bad.map((b) => `${b.email}: ${b.error}`).join("\n")}` : ""}`); setText(""); }
    }}>
      <p className="text-sm text-muted">Manual result upload (external games). Paste rows: <code>email, score, team</code></p>
      <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="asha@example.com, 1200, Team Nova" />
      <Button size="sm" disabled={busy || !text.trim()}>Record results</Button>
    </form>
  );
}

export function Danger({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  return (
    <Card><CardHeader title="More actions" />
      <div className="px-5 pb-5 flex flex-wrap gap-2">
        <ActionButton url={`/api/admin/activities/${id}/duplicate`} body={{ template: false }} size="sm" variant="secondary" success="Duplicated" onDone={(r) => router.push(`/admin/activities/${(r as { id: string }).id}/edit`)}>Duplicate</ActionButton>
        <ActionButton url={`/api/admin/activities/${id}/duplicate`} body={{ template: true }} size="sm" variant="secondary" success="Saved as template">Save as template</ActionButton>
        {status === "DRAFT" && <ActionButton method="DELETE" url={`/api/admin/activities/${id}`} size="sm" variant="danger" confirm="Delete this draft?" success="Deleted" onDone={() => router.push("/admin/activities")}>Delete draft</ActionButton>}
      </div>
    </Card>
  );
}
