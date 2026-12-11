"use client";
import * as React from "react";
import { Check, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { api } from "@/lib/client";
import { Badge, Button, Card, Input, Select, Table, Td, Th } from "@/components/ui";
import { useToast } from "@/components/client";
import { cn } from "@/lib/utils";

type F = { key: string; label: string; required: boolean };
type Row = { index: number; data: Record<string, string>; errors: string[]; action: "create" | "update" | "skip" };
type Outcome = { created: number; updated: number; failed: number; outcome: { row: number; email?: string; result: string; detail?: string }[] };
const STEPS = ["Upload", "Map columns", "Review", "Done"];

export function ImportWizard({ fields }: { fields: F[] }) {
  const toast = useToast();
  const [step, setStep] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [job, setJob] = React.useState<{ jobId: string; headers: string[]; totalRows: number; sample: Record<string, string>[] } | null>(null);
  const [mapping, setMapping] = React.useState<Record<string, string>>({});
  const [rows, setRows] = React.useState<Row[]>([]);
  const [edits, setEdits] = React.useState<Record<number, Record<string, string>>>({});
  const [view, setView] = React.useState<"all" | "skip" | "update">("skip");
  const [invite, setInvite] = React.useState(true);
  const [result, setResult] = React.useState<Outcome | null>(null);
  const call = async <T,>(fn: () => Promise<T>) => { setBusy(true); try { return await fn(); } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); } };

  const validate = async (e = edits) => {
    const r = await call(() => api<{ rows: Row[] }>("POST", `/api/admin/import/${job!.jobId}/validate`, { mapping, edits: e }));
    if (r) { setRows(r.rows); setStep(2); if (!r.rows.some((x) => x.action === "skip")) setView("all"); }
  };
  const summary = { create: rows.filter((r) => r.action === "create").length, update: rows.filter((r) => r.action === "update").length, skip: rows.filter((r) => r.action === "skip").length };

  return (
    <Card className="p-5 md:p-6">
      <ol className="flex flex-wrap gap-2 mb-6">
        {STEPS.map((s, i) => <li key={s} className={cn("flex items-center gap-2 rounded-full px-3 py-1 text-sm", i === step ? "bg-brand-500 text-white" : i < step ? "bg-brand-500/15" : "bg-surface2 text-muted")}><span className="font-semibold">{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>{s}</li>)}
      </ol>

      {step === 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          <label className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line p-10 text-center cursor-pointer hover:border-brand-500/60">
            {busy ? <Loader2 className="h-8 w-8 animate-spin text-brand-400" /> : <Upload className="h-8 w-8 text-brand-400" />}
            <span className="font-medium">Choose an .xlsx or .csv file</span><span className="text-xs text-muted">Up to 5,000 candidates · 10 MB</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const fd = new FormData(); fd.append("file", f);
              const r = await call(() => api<{ jobId: string; headers: string[]; mapping: Record<string, string>; totalRows: number; sample: Record<string, string>[] }>("POST", "/api/admin/import", fd));
              if (r) { setJob(r); setMapping(r.mapping); setStep(1); }
              e.target.value = "";
            }} />
          </label>
          <div className="space-y-3 text-sm">
            <p className="font-medium">Before you upload</p>
            <ul className="list-disc pl-5 space-y-1 text-muted"><li>Candidate name and email are required.</li><li>Only include an onboarding date if it's officially confirmed.</li><li>Each new candidate gets an individual, single-use activation link valid for 72 hours.</li><li>Use fictional data for testing.</li></ul>
            <a href="/api/admin/import/template" className="inline-flex items-center gap-2 text-brand-400 hover:underline"><Download className="h-4 w-4" />Download the Excel template</a>
          </div>
        </div>
      )}

      {step === 1 && job && (
        <div className="space-y-4">
          <p className="text-sm text-muted"><FileSpreadsheet className="inline h-4 w-4 mr-1" />{job.totalRows} rows detected. Match each HexaVerse field to a column in your file.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {fields.map((f) => (
              <div key={f.key} className="flex items-center gap-3">
                <span className="w-56 text-sm">{f.label}{f.required && <span className="text-rose-400"> *</span>}</span>
                <Select value={mapping[f.key] ?? ""} onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}><option value="">Not in file</option>{job.headers.map((h) => <option key={h} value={h}>{h}</option>)}</Select>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto"><Table><thead><tr>{job.headers.map((h) => <Th key={h}>{h}</Th>)}</tr></thead><tbody>{job.sample.map((r, i) => <tr key={i}>{job.headers.map((h) => <Td key={h} className="text-muted">{r[h]}</Td>)}</tr>)}</tbody></Table></div>
          <div className="flex gap-2"><Button variant="secondary" onClick={() => setStep(0)}>Back</Button><Button disabled={busy || !mapping.name || !mapping.email} onClick={() => validate()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Validate rows</Button></div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge tone="green" className="text-sm">{summary.create} new accounts</Badge><Badge tone="cyan" className="text-sm">{summary.update} updates to existing</Badge><Badge tone={summary.skip ? "red" : "default"} className="text-sm">{summary.skip} with errors</Badge>
          </div>
          <div className="flex gap-2 text-sm">{(["skip", "update", "all"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={cn("rounded-full border px-3 py-1", view === v ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>{v === "skip" ? "Needs fixing" : v === "update" ? "Updates" : "All rows"}</button>)}</div>
          <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-sm"><thead className="sticky top-0 bg-surface"><tr><Th>Row</Th><Th>Name</Th><Th>Email</Th><Th>Candidate ID</Th><Th>Result</Th></tr></thead>
              <tbody>{rows.filter((r) => view === "all" || r.action === view).slice(0, 500).map((r) => (
                <tr key={r.index} className={r.action === "skip" ? "bg-rose-500/5" : ""}>
                  <Td className="text-muted">{r.index + 2}</Td>
                  {(["name", "email", "candidateCode"] as const).map((k) => (
                    <Td key={k}>{r.action === "skip" ? <Input className="h-8" defaultValue={r.data[k] ?? ""} onBlur={(e) => setEdits({ ...edits, [r.index]: { ...(edits[r.index] ?? {}), [k]: e.target.value } })} /> : r.data[k]}</Td>
                  ))}
                  <Td>{r.action === "skip" ? <span className="text-rose-500 text-xs">{r.errors.join("; ")}</span> : <Badge tone={r.action === "create" ? "green" : "cyan"}>{r.action}</Badge>}</Td>
                </tr>
              ))}</tbody></table>
          </div>
          {summary.skip > 0 && <p className="text-xs text-muted">Fix values inline and re-validate, or continue — rows with errors are skipped and listed in the failure report.</p>}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-500 h-4 w-4" checked={invite} onChange={(e) => setInvite(e.target.checked)} />Send activation emails to new candidates now</label>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setStep(1)}>Back to mapping</Button>
            <Button variant="secondary" disabled={busy} onClick={() => validate()}>Re-validate</Button>
            <Button disabled={busy || summary.create + summary.update === 0} onClick={async () => {
              if (!confirm(`Create ${summary.create} and update ${summary.update} candidates${invite ? `, and email ${summary.create} activation links` : ""}?`)) return;
              const r = await call(() => api<Outcome>("POST", `/api/admin/import/${job!.jobId}/commit`, { mapping, edits, sendInvites: invite }));
              if (r) { setResult(r); setStep(3); }
            }}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Confirm import</Button>
          </div>
        </div>
      )}

      {step === 3 && result && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 max-w-lg">{[["Created", result.created, "text-emerald-400"], ["Updated", result.updated, "text-cyan-400"], ["Failed", result.failed, "text-rose-400"]].map(([l, n, c]) => <div key={l as string} className="rounded-xl bg-surface2 p-4"><p className="text-sm text-muted">{l}</p><p className={cn("font-display text-3xl font-bold", c as string)}>{n}</p></div>)}</div>
          <p className="text-sm text-muted">Invitation delivery status is shown per row. Without SMTP configured, emails go to the Outbox (Communications → Outbox).</p>
          <div className="max-h-72 overflow-auto rounded-xl border border-line"><table className="w-full text-sm"><tbody>{result.outcome.slice(0, 300).map((o) => <tr key={o.row}><Td className="text-muted">{o.row}</Td><Td>{o.email}</Td><Td><Badge tone={o.result === "FAILED" ? "red" : o.result === "CREATED" ? "green" : "cyan"}>{o.result.toLowerCase()}</Badge></Td><Td className="text-xs text-muted">{o.detail}</Td></tr>)}</tbody></table></div>
          <div className="flex gap-2"><a href={`/api/admin/import/${job!.jobId}/report`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white"><Download className="h-4 w-4" />Download success & failure report</a><Button variant="secondary" onClick={() => { setStep(0); setJob(null); setRows([]); setEdits({}); setResult(null); }}>Upload another file</Button></div>
        </div>
      )}
    </Card>
  );
}
