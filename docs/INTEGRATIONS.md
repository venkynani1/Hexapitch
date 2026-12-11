# Integrations

## Credentials and approvals checklist

| Integration | What's needed | Who provides it | Without it |
|---|---|---|---|
| PostgreSQL | `DATABASE_URL`, `DIRECT_URL` | Your cloud/DB provider | App won't start |
| Email (SMTP) | Host, port, user, password, approved sender address | Hexaware IT / email provider (e.g. Office 365 SMTP relay, SendGrid, SES) | Emails stored in the Outbox; activation links must be copied manually |
| Sender domain approval | SPF/DKIM for the `SMTP_FROM` domain | Hexaware IT | Emails may land in spam |
| Scheduler | `CRON_SECRET` (+ Vercel Cron, automatic) | You | Scheduled announcements, auto-open registration and reminders don't run |
| AI provider (optional) | OpenAI-compatible URL, API key, model | AI vendor; approval for sending activity briefs (no candidate data) | Offline generator is used |
| S3 storage (optional, pending adapter) | Endpoint, region, bucket, keys | Cloud provider | Files are stored in Postgres (≤10 MB) |
| External games | Game URL; for SDK games the game developer implements the contract below | Game developers | Use Mode 1 (new tab + manual results) |
| Data processing approval | Consent text, retention period | Hexaware HR / Legal | Edit in Platform settings before inviting real candidates |

## Game SDK

Three integration modes are supported (configure in **Admin → Game Studio**):

1. **External launch** — opens the URL in a new tab. Hosts upload results (email, score, team) on the activity page.
2. **Embedded** — sandboxed iframe, only when the game URL matches the allow-listed `https` origin. Use Mode 1 or 3 for results.
3. **Fully integrated** — the flow below. XP and event participation are recorded automatically.

### Flow

1. Candidate presses **Launch** in HexaVerse → redirected to `GAME_URL?hv_token=<jwt>`. The token is single use, expires in 10 minutes, and carries no personal data.
2. Your **server** exchanges it:

```
POST {APP_URL}/api/sdk/v1/session
X-HexaVerse-Game: <slug>
X-HexaVerse-Timestamp: <unix ms, within ±5 min>
X-HexaVerse-Nonce: <random, ≥8 chars, never reused>
X-HexaVerse-Signature: hex(HMAC-SHA256(secret, "<timestamp>.<nonce>.<raw JSON body>"))

{ "launchToken": "<hv_token>" }
→ 200 { "playerRef": "<valid 12 h>", "player": { "displayName", "house": { "name", "color" }, "avatar" }, "sessionId" }
```

3. Report results (same headers):

```
POST {APP_URL}/api/sdk/v1/results
{ "playerRef": "...", "externalId": "match-42-p7", "score": 1280, "durationMs": 600000, "teamName": "Nova", "meta": {} }
or { "results": [ ... up to 500 ... ] }
→ 200 { "ok": true, "results": [ { "duplicate": false, "score": 1280, "xp": 25 } ] }
```

Rules: `externalId` is unique per game (retries are safe); scores above the configured maximum return 400; reused nonces, bad signatures and stale timestamps return 401; launch tokens can be exchanged once. Candidate emails and phone numbers are never sent to games.

A dependency-free Node helper is in `sdk/hexaverse-game-sdk.mjs`:

```js
import { HexaVerse } from "./hexaverse-game-sdk.mjs";
const hv = new HexaVerse({ baseUrl: process.env.HEXAVERSE_URL, gameSlug: "hexa-battlegrounds", secret: process.env.HEXAVERSE_SECRET });
const { playerRef, player } = await hv.exchangeLaunchToken(req.query.hv_token);
await hv.submitResult({ playerRef, externalId: `${matchId}-${playerId}`, score });
```

Rotate a game's secret from its Game Studio page at any time.
