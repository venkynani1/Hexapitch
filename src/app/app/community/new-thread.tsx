"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { Button, Card, Input, Textarea } from "@/components/ui";
import { useAction } from "@/components/client";
import { cn } from "@/lib/utils";

export function NewThread({ communityId }: { communityId: string }) {
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState("DISCUSSION");
  const [title, setTitle] = React.useState("");
  const [bodyText, setBody] = React.useState("");
  const [opts, setOpts] = React.useState(["", ""]);
  const { busy, run } = useAction();
  const router = useRouter();
  if (!open) return <Button onClick={() => setOpen(true)}>Start a discussion</Button>;
  return (
    <Card className="p-5">
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const t = await run(() => api<{ id: string }>("POST", "/api/community/threads", { communityId, kind, title, body: bodyText, pollOptions: kind === "POLL" ? opts : undefined }), { refresh: false });
        if (t) router.push(`/app/community/thread/${t.id}`);
      }}>
        <div className="flex gap-2">{[["DISCUSSION", "Discussion"], ["POLL", "Poll"], ["RECRUIT", "Looking for team"]].map(([k, l]) => <button type="button" key={k} onClick={() => setKind(k)} className={cn("rounded-full border px-3 py-1 text-sm", kind === k ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>{l}</button>)}</div>
        <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={140} />
        <Textarea placeholder="Write something… use @displayname to mention someone" value={bodyText} onChange={(e) => setBody(e.target.value)} required rows={4} />
        {kind === "POLL" && <div className="space-y-2">{opts.map((o, i) => <Input key={i} placeholder={`Option ${i + 1}`} value={o} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />)}{opts.length < 6 && <button type="button" className="text-sm text-brand-400" onClick={() => setOpts([...opts, ""])}>Add option</button>}</div>}
        <p className="text-xs text-muted">Emails and phone numbers are hidden automatically. Keep it kind.</p>
        <div className="flex gap-2"><Button disabled={busy}>Post</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button></div>
      </form>
    </Card>
  );
}
