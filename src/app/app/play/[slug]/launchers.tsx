"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Plus } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Card, Input } from "@/components/ui";
import { useAction } from "@/components/client";

export function RoomLauncher({ slug, activityId }: { slug: string; activityId?: string }) {
  const router = useRouter();
  const { busy, run } = useAction();
  const [code, setCode] = React.useState("");
  return (
    <Card className="p-6 grid gap-6 md:grid-cols-2">
      <div>
        <p className="font-display text-lg font-semibold">Create a room</p>
        <p className="text-sm text-muted mt-1">You'll get a code to share. You start the game when everyone's in.</p>
        <Button className="mt-4" disabled={busy} onClick={async () => { const r = await run(() => api<{ code: string }>("POST", `/api/games/${slug}/rooms`, { activityId }), { refresh: false }); if (r) router.push(`/app/play/room/${r.code}`); }}><Plus className="h-4 w-4" />Create room</Button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); router.push(`/app/play/room/${code}`); }}>
        <p className="font-display text-lg font-semibold">Join a room</p>
        <div className="mt-4 flex gap-2"><Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" className="font-mono tracking-widest" maxLength={6} /><Button variant="secondary" disabled={code.length < 4}>Join</Button></div>
      </form>
    </Card>
  );
}

export function ExternalLauncher({ slug, mode, embed, allowedOrigin, activityId }: { slug: string; mode: string; embed: boolean; allowedOrigin: string | null; activityId?: string }) {
  const { busy, run } = useAction();
  const [src, setSrc] = React.useState<string | null>(null);
  return (
    <Card className="p-6">
      {src ? (
        <iframe src={src} title="Game" className="h-[70vh] w-full rounded-xl border border-line" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" allow="fullscreen" referrerPolicy="no-referrer" />
      ) : (
        <>
          <p className="text-muted text-sm">{mode === "EXTERNAL" ? "This game opens in a new tab. Your host will record results after the session." : mode === "INTEGRATED" ? "This game is connected to HexaVerse — your identity and score sync automatically and securely." : "This game plays right here."}</p>
          <Button className="mt-4" size="lg" disabled={busy} onClick={async () => {
            const w = mode !== "EMBED" || !embed ? window.open("about:blank", "_blank", "noopener") : null;
            const r = await run(() => api<{ url: string }>("POST", `/api/games/${slug}/launch`, { activityId }), { refresh: false });
            if (!r) { w?.close(); return; }
            if (mode === "EMBED" && embed) setSrc(r.url); else if (w) w.location.href = r.url; else window.location.href = r.url;
          }}><ExternalLink className="h-4 w-4" />Launch game</Button>
          {mode === "EMBED" && !embed && <p className="mt-2 text-xs text-muted">Embedding isn't allowed for {allowedOrigin ?? "this site"}, so it opens in a new tab.</p>}
        </>
      )}
    </Card>
  );
}
