"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Input } from "@/components/ui";
import { useAction } from "@/components/client";

export function AddByEmail({ groupId }: { groupId: string }) {
  const [emails, setEmails] = React.useState("");
  const { busy, run } = useAction();
  return (
    <form className="flex gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const r = await run(async () => {
        const { ids, missing } = await api<{ ids: string[]; missing: string[] }>("POST", "/api/admin/candidates/resolve", { emails: emails.split(/[\s,;]+/).filter(Boolean) });
        if (ids.length) await api("POST", "/api/admin/candidates/bulk", { ids, action: "group", value: groupId });
        return { added: ids.length, missing };
      }, { success: "Members added" });
      if (r) { if (r.missing.length) alert(`Not found: ${r.missing.join(", ")}`); setEmails(""); }
    }}><Input className="h-8" placeholder="emails, comma separated" value={emails} onChange={(e) => setEmails(e.target.value)} /><Button size="sm" variant="secondary" disabled={busy || !emails}>Add</Button></form>
  );
}
