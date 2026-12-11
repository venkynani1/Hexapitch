"use client";
import * as React from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select, Textarea } from "../ui";
import { useAction, MultiSelect } from "../client";

export type FieldDef =
  | { name: string; label: string; type: "text" | "textarea" | "number" | "color" | "datetime" | "date" | "url"; hint?: string; required?: boolean; placeholder?: string; full?: boolean }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; hint?: string; required?: boolean; full?: boolean }
  | { name: string; label: string; type: "multiselect"; options: { id: string; name: string }[]; hint?: string; full?: boolean }
  | { name: string; label: string; type: "checkbox"; hint?: string; full?: boolean }
  | { name: string; label: string; type: "rows"; columns: { name: string; label: string; type: "text" | "number" }[]; hint?: string; full?: boolean };

type Values = Record<string, unknown>;

const toLocal = (v: unknown, dateOnly = false) => {
  if (!v) return "";
  const d = new Date(String(v));
  if (isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, dateOnly ? 10 : 16);
};

/** Schema-driven create/edit form that posts to the generic CRUD API (or any endpoint). */
export function CrudForm({ fields, initial = {}, entity, id, endpoint, method, onDone, submitLabel, extra }: {
  fields: FieldDef[]; initial?: Values; entity?: string; id?: string; endpoint?: string; method?: string; onDone?: (r: unknown) => void; submitLabel?: string; extra?: Values;
}) {
  const [v, setV] = React.useState<Values>(() => {
    const out: Values = {};
    for (const f of fields) {
      const iv = initial[f.name];
      if (f.type === "datetime") out[f.name] = toLocal(iv);
      else if (f.type === "date") out[f.name] = toLocal(iv, true);
      else if (f.type === "checkbox") out[f.name] = iv ?? false;
      else if (f.type === "multiselect" || f.type === "rows") out[f.name] = iv ?? [];
      else out[f.name] = iv ?? (f.type === "select" ? f.options[0]?.value ?? "" : "");
    }
    return out;
  });
  const { busy, run } = useAction();
  const set = (k: string, val: unknown) => setV((x) => ({ ...x, [k]: val }));
  const url = endpoint ?? (id ? `/api/admin/crud/${entity}/${id}` : `/api/admin/crud/${entity}`);

  return (
    <form className="grid gap-4 md:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      const payload: Values = { ...extra };
      for (const f of fields) {
        const val = v[f.name];
        if (f.type === "datetime" || f.type === "date") payload[f.name] = val ? new Date(String(val)).toISOString() : null;
        else if (f.type === "number") payload[f.name] = val === "" || val == null ? null : Number(val);
        else if (f.type === "rows") payload[f.name] = (val as Values[]).map((r) => Object.fromEntries(f.columns.map((c) => [c.name, c.type === "number" ? Number(r[c.name]) : r[c.name]])));
        else payload[f.name] = val;
      }
      const r = await run(() => api(method ?? (id ? "PATCH" : "POST"), url, payload), { success: "Saved" });
      if (r !== undefined) onDone?.(r);
    }}>
      {fields.map((f) => {
        const full = f.full || f.type === "textarea" || f.type === "rows" || f.type === "multiselect";
        const cls = full ? "md:col-span-2" : "";
        if (f.type === "checkbox") return <label key={f.name} className={`flex items-center gap-3 text-sm ${cls}`}><input type="checkbox" className="h-4 w-4 accent-brand-500" checked={!!v[f.name]} onChange={(e) => set(f.name, e.target.checked)} />{f.label}{f.hint && <span className="text-xs text-muted">({f.hint})</span>}</label>;
        if (f.type === "select") return <Field key={f.name} label={f.label} hint={f.hint} className={cls}><Select value={String(v[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} required={f.required}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>;
        if (f.type === "multiselect") return <Field key={f.name} label={f.label} hint={f.hint} className={cls}><MultiSelect options={f.options} value={v[f.name] as string[]} onChange={(x) => set(f.name, x)} /></Field>;
        if (f.type === "textarea") return <Field key={f.name} label={f.label} hint={f.hint} className={cls}><Textarea value={String(v[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} required={f.required} rows={5} placeholder={f.placeholder} /></Field>;
        if (f.type === "rows") {
          const rows = v[f.name] as Values[];
          return (
            <div key={f.name} className={`space-y-2 ${cls}`}>
              <span className="text-sm font-medium">{f.label}</span>{f.hint && <span className="block text-xs text-muted">{f.hint}</span>}
              {rows.map((r, i) => (
                <div key={i} className="flex gap-2">
                  {f.columns.map((c) => <Input key={c.name} aria-label={c.label} placeholder={c.label} type={c.type} value={String(r[c.name] ?? "")} onChange={(e) => set(f.name, rows.map((x, j) => (j === i ? { ...x, [c.name]: e.target.value } : x)))} />)}
                  <button type="button" aria-label="Remove row" className="rounded-lg p-2 text-muted hover:text-rose-400" onClick={() => set(f.name, rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              <Button type="button" variant="secondary" size="sm" onClick={() => set(f.name, [...rows, {}])}><Plus className="h-4 w-4" />Add row</Button>
            </div>
          );
        }
        return (
          <Field key={f.name} label={f.label} hint={f.hint} className={cls}>
            <Input type={f.type === "datetime" ? "datetime-local" : f.type === "url" ? "text" : f.type} value={String(v[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} required={f.required} placeholder={"placeholder" in f ? f.placeholder : undefined} step={f.type === "number" ? "any" : undefined} className={f.type === "color" ? "h-10 p-1" : ""} />
          </Field>
        );
      })}
      <div className="md:col-span-2 flex gap-2"><Button disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{submitLabel ?? (id ? "Save changes" : "Create")}</Button></div>
    </form>
  );
}

/** Opens a CrudForm in a modal. */
import { ModalButton } from "../client";
export function CrudModal({ label, title, variant, size, ...p }: { label: React.ReactNode; title: string; variant?: "primary" | "secondary" | "ghost"; size?: "sm" | "md" } & React.ComponentProps<typeof CrudForm>) {
  return <ModalButton label={label} title={title} variant={variant} size={size} wide>{(close) => <CrudForm {...p} onDone={(r) => { close(); p.onDone?.(r); }} />}</ModalButton>;
}
