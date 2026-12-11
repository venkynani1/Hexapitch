"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Table, Th, Td } from "@/components/ui";
import { useAction } from "@/components/client";

export function Matrix({ perms, roles, initial }: { perms: Record<string, string>; roles: string[]; initial: Record<string, string[]> }) {
  const [m, setM] = React.useState(initial);
  const { busy, run } = useAction();
  return (
    <div className="space-y-3">
      <Table><thead><tr><Th>Permission</Th>{roles.map((r) => <Th key={r} className="text-center">{r.replace("_", " ").toLowerCase()}</Th>)}</tr></thead>
        <tbody>{Object.entries(perms).map(([k, l]) => <tr key={k}><Td><p>{l}</p><p className="text-xs text-muted font-mono">{k}</p></Td>{roles.map((r) => <Td key={r} className="text-center"><input type="checkbox" aria-label={`${r} ${l}`} className="h-4 w-4 accent-brand-500" checked={m[r].includes(k)} onChange={(e) => setM({ ...m, [r]: e.target.checked ? [...m[r], k] : m[r].filter((x) => x !== k) })} /></Td>)}</tr>)}</tbody></Table>
      <Button disabled={busy} onClick={() => run(() => api("POST", "/api/admin/permissions", { matrix: m }), { success: "Permissions saved" })}>Save permissions</Button>
    </div>
  );
}
