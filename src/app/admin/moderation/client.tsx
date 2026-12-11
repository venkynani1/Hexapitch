"use client";
import * as React from "react";
import { api } from "@/lib/client";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ActionButton, ModalButton, useAction } from "@/components/client";

export function ModActions({ reportId, targetType, targetId, compact, removed, pinned, locked, unrestrict }: { reportId?: string; targetType: string; targetId?: string; compact?: boolean; removed?: boolean; pinned?: boolean; locked?: boolean; unrestrict?: boolean }) {
  const b = (action: string, label: string, extra: Record<string, unknown> = {}, confirm?: string) => <ActionButton key={action} url="/api/admin/moderation" body={{ action, reportId, targetType, targetId, ...extra }} size="sm" variant={action === "remove" || action === "restrict" ? "danger" : "secondary"} confirm={confirm} success="Done">{label}</ActionButton>;
  if (unrestrict) return b("unrestrict", "Lift restriction");
  if (compact) return <span className="flex shrink-0 gap-1">{removed ? b("restore", "Restore") : b("remove", "Remove")}{b(pinned ? "unpin" : "pin", pinned ? "Unpin" : "Pin")}{b(locked ? "unlock" : "lock", locked ? "Unlock" : "Lock")}</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {targetType !== "USER" && b("remove", "Remove content")}
      {b("restrict", "Restrict author 7 days", { days: 7 }, "Restrict this author from posting for 7 days?")}
      {targetType === "THREAD" && b("lock", "Lock thread")}
      {b("dismiss", "Dismiss report")}
    </div>
  );
}

export function PostAsTeam({ communities }: { communities: { id: string; name: string }[] }) {
  return (
    <ModalButton label="Post announcement" title="Post as the engagement team" variant="secondary">{(close) => <Inner communities={communities} close={close} />}</ModalButton>
  );
}
function Inner({ communities, close }: { communities: { id: string; name: string }[]; close: () => void }) {
  const [v, setV] = React.useState({ communityId: communities[0]?.id ?? "", title: "", body: "" });
  const { busy, run } = useAction();
  return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api("POST", "/api/community/threads", { ...v, kind: "ANNOUNCEMENT" }), { success: "Posted" }); if (r) close(); }}>
      <Field label="Space"><Select value={v.communityId} onChange={(e) => setV({ ...v, communityId: e.target.value })}>{communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      <Field label="Title"><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} required /></Field>
      <Field label="Message"><Textarea rows={4} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} required /></Field>
      <Button disabled={busy}>Post</Button>
    </form>
  );
}
