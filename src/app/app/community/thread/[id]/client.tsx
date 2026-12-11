"use client";
import * as React from "react";
import { Flag, MoreHorizontal, UserX } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Textarea } from "@/components/ui";
import { useAction, useToast } from "@/components/client";
import { cn } from "@/lib/utils";

const EMOJI = ["👍", "🔥", "🎉", "💡", "❤️", "😂"];

export function Reactions({ targetType, targetId, counts }: { targetType: string; targetId: string; counts: Record<string, { n: number; mine: boolean }> }) {
  const { run } = useAction();
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {EMOJI.map((e) => {
        const c = counts[e];
        if (!c) return <button key={e} onClick={() => run(() => api("POST", "/api/community/react", { targetType, targetId, emoji: e }))} className="rounded-full border border-transparent px-2 py-0.5 text-sm opacity-40 hover:opacity-100 hover:border-line" aria-label={`React ${e}`}>{e}</button>;
        return <button key={e} onClick={() => run(() => api("POST", "/api/community/react", { targetType, targetId, emoji: e }))} className={cn("rounded-full border px-2 py-0.5 text-sm", c.mine ? "border-brand-500 bg-brand-500/15" : "border-line")} aria-pressed={c.mine}>{e} {c.n}</button>;
      })}
    </div>
  );
}

export function ReplyBox({ threadId }: { threadId: string }) {
  const [text, setText] = React.useState("");
  const { busy, run } = useAction();
  return (
    <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => api("POST", `/api/community/threads/${threadId}/posts`, { body: text })); if (r) setText(""); }}>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" rows={3} required maxLength={3000} />
      <Button disabled={busy || !text.trim()}>Reply</Button>
    </form>
  );
}

export function PollBox({ threadId, options, counts, mine }: { threadId: string; options: string[]; counts: number[]; mine: number | null }) {
  const { run } = useAction();
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <div className="mt-4 space-y-2">
      {options.map((o, i) => (
        <button key={i} onClick={() => run(() => api("POST", "/api/community/vote", { threadId, option: i }))} className={cn("relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm", mine === i ? "border-brand-500" : "border-line")}>
          <span className="absolute inset-y-0 left-0 bg-brand-500/20" style={{ width: `${total ? (counts[i] / total) * 100 : 0}%` }} />
          <span className="relative flex justify-between"><span>{o}</span><span className="text-muted">{total ? Math.round((counts[i] / total) * 100) : 0}%</span></span>
        </button>
      ))}
      <p className="text-xs text-muted">{total} votes{mine != null ? " · tap another option to change your vote" : ""}</p>
    </div>
  );
}

export function ItemMenu({ targetType, targetId, authorId }: { targetType: string; targetId: string; authorId: string }) {
  const [open, setOpen] = React.useState(false);
  const toast = useToast();
  const report = async () => {
    const reason = prompt("What's wrong with this post?");
    if (!reason) return;
    try { await api("POST", "/api/community/report", { targetType, targetId, reason }); toast("Reported — the moderators will review it."); } catch (e) { toast((e as Error).message, "err"); }
    setOpen(false);
  };
  const block = async () => {
    if (!confirm("Block this person? You won't see their posts.")) return;
    try { await api("POST", "/api/community/block", { userId: authorId, block: true }); toast("Blocked"); location.reload(); } catch (e) { toast((e as Error).message, "err"); }
  };
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="rounded-lg p-1.5 text-muted hover:bg-surface2" aria-label="More options" aria-expanded={open}><MoreHorizontal className="h-4 w-4" /></button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-line bg-surface p-1 shadow-xl">
          <button onClick={report} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface2"><Flag className="h-4 w-4" />Report</button>
          <button onClick={block} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface2"><UserX className="h-4 w-4" />Block user</button>
        </div>
      )}
    </div>
  );
}
