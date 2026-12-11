"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select } from "@/components/ui";
import { ActionButton, ModalButton, useAction } from "@/components/client";

const ROLES = [["ENGAGEMENT_ADMIN", "Engagement Admin"], ["EVENT_HOST", "Event Host"], ["EVALUATOR", "Evaluator"], ["SUPER_ADMIN", "Super Admin"]];

export function NewAdmin({ canSuper }: { canSuper: boolean }) {
  return <ModalButton label="Invite admin" title="Invite an admin">{(close) => <NewInner canSuper={canSuper} close={close} />}</ModalButton>;
}
function NewInner({ canSuper, close }: { canSuper: boolean; close: () => void }) {
  const [v, setV] = React.useState({ name: "", email: "", role: "ENGAGEMENT_ADMIN" });
  const { busy, run } = useAction();
  return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api("POST", "/api/admin/admins", v), { success: "Invitation sent" }); if (r) close(); }}>
      <Field label="Name"><Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required /></Field>
      <Field label="Work email"><Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} required /></Field>
      <Field label="Role"><Select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>{ROLES.filter(([r]) => canSuper || r !== "SUPER_ADMIN").map(([r, l]) => <option key={r} value={r}>{l}</option>)}</Select></Field>
      <Button disabled={busy}>Send invitation</Button>
    </form>
  );
}

export function AdminRowActions({ id, status, role, overrides, perms, canSuper }: { id: string; status: string; role: string; overrides: { permission: string; granted: boolean }[]; perms: Record<string, string>; canSuper: boolean }) {
  return (
    <div className="flex flex-wrap justify-end gap-1">
      <ModalButton label="Role & permissions" title="Role & permission overrides" size="sm" variant="ghost" wide>{(close) => <PermEditor id={id} role={role} overrides={overrides} perms={perms} canSuper={canSuper} close={close} />}</ModalButton>
      {status === "INVITED" && <ActionButton url={`/api/admin/admins/${id}`} body={{ action: "resend" }} size="sm" variant="ghost" success="Resent">Resend invite</ActionButton>}
      {status !== "DISABLED" ? <ActionButton url={`/api/admin/admins/${id}`} body={{ action: "disable" }} size="sm" variant="ghost" confirm="Disable this admin? They'll be signed out.">Disable</ActionButton> : <ActionButton url={`/api/admin/admins/${id}`} body={{ action: "enable" }} size="sm" variant="ghost">Enable</ActionButton>}
    </div>
  );
}
function PermEditor({ id, role, overrides, perms, canSuper, close }: { id: string; role: string; overrides: { permission: string; granted: boolean }[]; perms: Record<string, string>; canSuper: boolean; close: () => void }) {
  const [r, setR] = React.useState(role);
  const [o, setO] = React.useState<Record<string, "" | "grant" | "deny">>(Object.fromEntries(overrides.map((x) => [x.permission, x.granted ? "grant" : "deny"])));
  const { busy, run } = useAction();
  return (
    <div className="space-y-4">
      <Field label="Role"><Select value={r} onChange={(e) => setR(e.target.value)}>{ROLES.filter(([x]) => canSuper || x !== "SUPER_ADMIN").map(([x, l]) => <option key={x} value={x}>{l}</option>)}</Select></Field>
      <p className="text-sm text-muted">Overrides apply on top of the role's permissions (set in Permissions).</p>
      <div className="grid gap-1.5 md:grid-cols-2 max-h-80 overflow-y-auto">{Object.entries(perms).map(([k, l]) => <label key={k} className="flex items-center justify-between gap-2 rounded-lg bg-surface2 px-3 py-1.5 text-sm"><span>{l}</span><select value={o[k] ?? ""} onChange={(e) => setO({ ...o, [k]: e.target.value as "" })} className="rounded border border-line bg-surface px-1 text-xs"><option value="">Role default</option><option value="grant">Grant</option><option value="deny">Deny</option></select></label>)}</div>
      <Button disabled={busy} onClick={async () => { const res = await run(() => api("POST", `/api/admin/admins/${id}`, { action: "update", role: r, overrides: Object.entries(o).filter(([, v]) => v).map(([permission, v]) => ({ permission, granted: v === "grant" })) }), { success: "Saved" }); if (res) close(); }}>Save</Button>
    </div>
  );
}
