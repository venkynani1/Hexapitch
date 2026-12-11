"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { Button, Input, Select, StatusBadge, Table, Td, Th, Badge } from "@/components/ui";
import { useAction } from "@/components/client";
import { relTime } from "@/lib/utils";

type Row = { id: string; name: string; email: string; account: string; status: string; code: string; batch: string; college: string; house: string; houseColor: string; xp: number; lastActive: string | null; deletion: boolean };
type Opt = { id: string; name: string };

export function CandidateTable({ rows, filters, options, statusLabels, page, pages, canManage, canStatus }: { rows: Row[]; filters: Record<string, string | undefined>; options: { batches: Opt[]; colleges: Opt[]; tracks: Opt[]; houses: Opt[]; groups: Opt[] }; statusLabels: Record<string, string>; page: number; pages: number; canManage: boolean; canStatus: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [sel, setSel] = React.useState<string[]>([]);
  const [bulk, setBulk] = React.useState("");
  const [value, setValue] = React.useState("");
  const { busy, run } = useAction();
  const setF = (k: string, v: string) => { const n = new URLSearchParams(sp.toString()); if (v) n.set(k, v); else n.delete(k); n.delete("page"); router.push(`${path}?${n}`); };
  const all = rows.length > 0 && sel.length === rows.length;
  const sf = (k: string, label: string, opts: Opt[]) => <Select aria-label={label} className="w-auto h-9" value={filters[k] ?? ""} onChange={(e) => setF(k, e.target.value)}><option value="">{label}</option>{opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setF("q", new FormData(e.currentTarget).get("q") as string); }}><Input name="q" defaultValue={filters.q} placeholder="Search name, email, ID" className="h-9 w-64" /></form>
        <Select aria-label="Onboarding status" className="w-auto h-9" value={filters.status ?? ""} onChange={(e) => setF("status", e.target.value)}><option value="">All statuses</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select aria-label="Account" className="w-auto h-9" value={filters.account ?? ""} onChange={(e) => setF("account", e.target.value)}><option value="">All accounts</option><option value="INVITED">Not activated</option><option value="ACTIVE">Active</option><option value="DISABLED">Deactivated</option></Select>
        {sf("batchId", "All batches", options.batches)}{sf("collegeId", "All colleges", options.colleges)}{sf("trackId", "All tracks", options.tracks)}{sf("houseId", "All houses", options.houses)}{sf("groupId", "All groups", options.groups)}
      </div>
      {canManage && sel.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 p-2.5">
          <span className="text-sm font-medium px-1">{sel.length} selected</span>
          <Select className="w-auto h-9" value={bulk} onChange={(e) => { setBulk(e.target.value); setValue(""); }}>
            <option value="">Choose action…</option>
            <option value="resend">Resend invitation</option>
            {canStatus && <option value="status">Set onboarding status</option>}
            <option value="deactivate">Deactivate accounts</option><option value="activate">Reactivate accounts</option>
            <option value="expiry">Set account expiry</option><option value="revoke">Revoke sessions</option>
            <option value="group">Add to group</option><option value="house">Assign house</option>
          </Select>
          {bulk === "status" && <Select className="w-auto h-9" value={value} onChange={(e) => setValue(e.target.value)}><option value="">Status…</option>{Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}
          {bulk === "group" && <Select className="w-auto h-9" value={value} onChange={(e) => setValue(e.target.value)}><option value="">Group…</option>{options.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}
          {bulk === "house" && <Select className="w-auto h-9" value={value} onChange={(e) => setValue(e.target.value)}><option value="">House…</option><option value="auto">Auto-balance</option>{options.houses.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}
          {bulk === "expiry" && <Input type="date" className="w-auto h-9" value={value} onChange={(e) => setValue(e.target.value)} />}
          <Button size="sm" disabled={busy || !bulk || (["status", "group", "house"].includes(bulk) && !value)} onClick={async () => {
            if (!confirm(`Apply "${bulk}" to ${sel.length} candidates?`)) return;
            const r = await run(() => api<{ done: number }>("POST", "/api/admin/candidates/bulk", { ids: sel, action: bulk, value: value || null }), { success: "Done" });
            if (r) setSel([]);
          }}>Apply</Button>
          <button className="text-sm text-muted ml-auto px-2" onClick={() => setSel([])}>Clear selection</button>
        </div>
      )}
      <Table>
        <thead><tr>
          {canManage && <Th className="w-8"><input type="checkbox" aria-label="Select all" className="accent-brand-500" checked={all} onChange={() => setSel(all ? [] : rows.map((r) => r.id))} /></Th>}
          <Th>Candidate</Th><Th>ID</Th><Th>Batch</Th><Th>College</Th><Th>House</Th><Th>Onboarding</Th><Th>Account</Th><Th className="text-right">XP</Th><Th>Last active</Th>
        </tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-surface2/50">
              {canManage && <Td><input type="checkbox" aria-label={`Select ${r.name}`} className="accent-brand-500" checked={sel.includes(r.id)} onChange={() => setSel(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} /></Td>}
              <Td><Link href={`/admin/candidates/${r.id}`} className="font-medium hover:text-brand-400">{r.name}</Link><p className="text-xs text-muted">{r.email}</p>{r.deletion && <Badge tone="red">Deletion requested</Badge>}</Td>
              <Td className="text-muted whitespace-nowrap">{r.code}</Td><Td className="whitespace-nowrap">{r.batch}</Td><Td className="max-w-[180px] truncate">{r.college}</Td>
              <Td><span className="inline-flex items-center gap-1.5"><span className="hex h-2.5 w-2.5" style={{ background: r.houseColor }} />{r.house}</span></Td>
              <Td><StatusBadge status={r.status} label={statusLabels[r.status]} /></Td><Td><StatusBadge status={r.account} /></Td>
              <Td className="text-right tabular-nums">{r.xp}</Td><Td className="text-muted whitespace-nowrap">{r.lastActive ? relTime(r.lastActive) : "Never"}</Td>
            </tr>
          ))}
          {!rows.length && <tr><Td colSpan={10} className="text-center text-muted py-10">No candidates match these filters.</Td></tr>}
        </tbody>
      </Table>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setF("page", String(page - 1))}>Previous</Button>
          <span className="text-muted">Page {page} of {pages}</span>
          <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => { const n = new URLSearchParams(sp.toString()); n.set("page", String(page + 1)); router.push(`${path}?${n}`); }}>Next</Button>
        </div>
      )}
    </div>
  );
}
