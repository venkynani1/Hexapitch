import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { env } from "@/lib/env";
import { PageTitle, Card, CardHeader, Badge } from "@/components/ui";

export const metadata = { title: "Integrations" };

const Code = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-xl bg-navy-950 p-4 text-xs leading-relaxed text-cyan-100">{children}</pre>;

export default async function Integrations() {
  await staffPage("games.manage");
  const games = await prisma.game.findMany({ where: { integrationMode: { not: "BUILTIN" } } });
  const items = [
    { name: "Email (SMTP)", ok: !!env.smtpHost, note: env.smtpHost ? env.smtpHost : "Not configured — emails go to the Outbox. Set SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM." },
    { name: "AI provider", ok: !!env.llmUrl, note: env.llmUrl ? env.llmModel : "Offline generator in use. Set LLM_API_URL, LLM_API_KEY, LLM_MODEL (any OpenAI-compatible endpoint)." },
    { name: "File storage", ok: env.storageDriver === "db", note: env.storageDriver === "db" ? "Files stored in Postgres (fine for demos, < 10 MB). For production, use S3-compatible storage." : "S3 configured" },
    { name: "Scheduler", ok: !!env.cronSecret, note: env.cronSecret ? "Call /api/cron every 5 minutes (vercel.json includes this)." : "Set CRON_SECRET so scheduled announcements and reminders run." },
  ];
  return (
    <div className="space-y-6">
      <PageTitle title="Integrations" sub="External services and the HexaVerse Game SDK." />
      <div className="grid gap-3 md:grid-cols-2">{items.map((i) => <Card key={i.name} className="p-4"><div className="flex items-center justify-between"><p className="font-medium">{i.name}</p><Badge tone={i.ok ? "green" : "amber"}>{i.ok ? "configured" : "action needed"}</Badge></div><p className="text-sm text-muted mt-1">{i.note}</p></Card>)}</div>
      <Card><CardHeader title="Registered external games" /><ul className="px-5 pb-5 space-y-1.5 text-sm">{games.map((g) => <li key={g.id} className="flex justify-between"><Link href={`/admin/games/${g.id}`} className="hover:text-brand-400">{g.name}</Link><span className="text-muted">{g.integrationMode.toLowerCase()} · {g.url}</span></li>)}</ul></Card>
      <Card className="p-5 space-y-5">
        <div><h2 className="font-display text-xl font-semibold">Game SDK — integration contract</h2><p className="text-sm text-muted mt-1">Any game can connect without changes to HexaVerse. Pick the mode that matches what the game supports — don't assume every site allows embedding or single sign-on.</p></div>
        <div className="grid gap-4 md:grid-cols-3 text-sm">
          <div className="rounded-xl border border-line p-4"><p className="font-semibold">Mode 1 — External launch</p><p className="text-muted mt-1">Opens the game URL in a new tab. After the session, the host uploads results (email, score, team) from the activity page.</p></div>
          <div className="rounded-xl border border-line p-4"><p className="font-semibold">Mode 2 — Embedded</p><p className="text-muted mt-1">Rendered in a sandboxed iframe only if the game URL matches the allow-listed https origin. Results via Mode 1 upload or Mode 3 callbacks.</p></div>
          <div className="rounded-xl border border-line p-4"><p className="font-semibold">Mode 3 — Fully integrated</p><p className="text-muted mt-1">Short-lived launch token → signed session exchange → signed, idempotent result callbacks. XP is awarded automatically.</p></div>
        </div>
        <div className="space-y-3 text-sm">
          <p className="font-semibold">1. Launch</p><p className="text-muted">When a candidate presses Launch, HexaVerse redirects to your URL with <code>?hv_token=…</code> — a single-use JWT valid for 10 minutes. It contains no personal data.</p>
          <p className="font-semibold">2. Exchange (server-to-server)</p>
          <Code>{`POST ${env.appUrl}/api/sdk/v1/session
Headers:
  X-HexaVerse-Game: <game slug>
  X-HexaVerse-Timestamp: <unix ms>          (must be within 5 minutes)
  X-HexaVerse-Nonce: <random, ≥8 chars>     (single use — replays are rejected)
  X-HexaVerse-Signature: hex(HMAC_SHA256(secret, "<timestamp>.<nonce>.<raw body>"))
Body: { "launchToken": "<hv_token>" }

200 → { "playerRef": "<12h token>", "player": { "displayName": "NilaCodes", "house": { "name": "Phoenix", "color": "#e11d48" }, "avatar": {…} }, "sessionId": null }`}</Code>
          <p className="text-muted">Candidate emails and phone numbers are never shared with games.</p>
          <p className="font-semibold">3. Report results</p>
          <Code>{`POST ${env.appUrl}/api/sdk/v1/results      (same signed headers)
Body: { "playerRef": "…", "externalId": "match-42-p7", "score": 1280, "durationMs": 600000, "teamName": "Nova", "meta": {} }
   or { "results": [ {…}, {…} ] }   (up to 500)

200 → { "ok": true, "results": [ { "duplicate": false, "score": 1280, "xp": 25 } ] }`}</Code>
          <p className="text-muted">Results are idempotent on <code>externalId</code> per game, scores above the configured maximum are rejected, and XP respects the per-day reward cap.</p>
          <p className="font-semibold">Node helper</p>
          <Code>{`import { HexaVerse } from "./hexaverse-game-sdk.mjs";   // from the repo's /sdk folder
const hv = new HexaVerse({ baseUrl: "${env.appUrl}", gameSlug: "hexa-battlegrounds", secret: process.env.HEXAVERSE_SECRET });
const { playerRef, player } = await hv.exchangeLaunchToken(req.query.hv_token);
await hv.submitResult({ playerRef, externalId: \`\${matchId}-\${player.displayName}\`, score });`}</Code>
        </div>
      </Card>
    </div>
  );
}
