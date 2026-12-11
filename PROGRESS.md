# Development progress

Last updated: 11 Dec 2026. Status legend: ✅ done (frontend + backend + persistence + permissions + covered by tests or verified in the browser) · 🟡 done with a stated limitation · ⏳ pending.

## Summary

All seven phases from the brief have been implemented as one Next.js application. The production build compiles 59 pages and 102 API routes, and **26 automated tests pass**, including all seven end-to-end workflows (A–G) over real HTTP. Items that are partially done or not done are listed honestly under [Pending](#pending-functionality) and [Known limitations](#known-limitations).

## Architecture decisions

| Brief asked for | Built | Why |
|---|---|---|
| Next.js frontend + NestJS REST backend | One Next.js 15 app; REST route handlers under `/api` with a service layer in `src/lib/services` | Deploys to Vercel as one project, runs with `npm run dev` on a restricted laptop (no Docker/admin). The service layer keeps business logic framework-independent, so it can be moved behind NestJS later. |
| Socket.IO + Redis live state | Server-authoritative state in Postgres, polled every 1 s, optimistic-concurrency `version` columns, lazy timer expiry | Vercel serverless functions can't hold WebSockets. Server timestamps drive all timers, so clients can't cheat the clock. |
| Redis queues / background jobs | Vercel Cron → `/api/cron` every 5 minutes; Postgres-backed rate limiting | No extra infrastructure. |
| S3 object storage | Files stored in Postgres (≤10 MB) with signed, expiring download URLs | Works everywhere; S3 adapter is a pending item. |
| Shadcn UI | Own small component kit in the same style (`src/components/ui.tsx`) | No CLI/registry access needed; fewer dependencies. |
| Docker Compose | Provided (`docker-compose.yml`, `Dockerfile`) but optional | Some machines can't run Docker. |

## Completed functionality

### Phase 1 — foundation, auth, roles, onboarding
- ✅ Full normalised schema (71 models): users, profiles, roles/permissions, batches, colleges, tracks, groups, invitations, imports, houses, activities, registrations, teams, games, sessions, results, quizzes, questions, attempts, missions, seasons, XP/coin ledgers, achievements, rewards, redemptions, learning, submissions, rubrics, evaluations, certificates, communities, threads, posts, reactions, polls, reports, notifications, announcements, email logs, feedback, budgets, audit logs, config, files, AI generations.
- ✅ Session auth (hashed tokens, HttpOnly cookies, revocation), bcrypt passwords, strength rules, lockout after failed sign-ins, rate limiting.
- ✅ Five roles; configurable role→permission matrix; per-admin grant/deny overrides; server-side checks on every route; host/evaluator assignment checks.
- ✅ Bulk upload: XLSX/CSV, header detection, manual column mapping, preview, validation (email format, duplicates in file, existing accounts, ID clashes, dates), inline correction, confirm, update-instead-of-duplicate, per-row results, downloadable success/failure report, downloadable template.
- ✅ Single-use, expiring activation links (72 h); optional emailed temporary passwords with forced reset; resend, reset password, activate/deactivate, expiry, session revocation, bulk resend.
- ✅ Configurable onboarding statuses; only `candidates.status` holders can change official status; engagement never changes it.

### Phase 2 — candidate experience, admin portal, activities, communications
- ✅ Cinematic, skippable welcome journey (avatar, display name, house reveal, XP/coins explainer, first mission, badge, confetti; respects reduced motion).
- ✅ Mobile-first dashboard: greeting, avatar, level hex with XP ring, coins, house, streak, live-now banner, upcoming events, recommendations, missions, season progress, achievements, announcements, quick games, 14-day calendar, My Segue Journey (confirmed milestones only — no invented countdowns).
- ✅ All 12 candidate navigation areas.
- ✅ Activity engine: 20 activity types, 9-step wizard (type, details, audience, participation, schedule, scoring & rewards, hosts & evaluators, preview, publish), invitation-only lists, prerequisites, teams with join codes, capacity + waitlist with automatic promotion, reminders, recurring activities, templates, duplication, full lifecycle Draft → … → Archived, attendance, manual scores, result publication with ranks, XP, coins, badges and certificates (idempotent).
- ✅ Admin portal: collapsible permission-filtered sidebar, ⌘K command palette with candidate/activity search, Command Centre with calculated metrics and filters.
- ✅ Communications: targeted announcements (batch/college/track/house/group/status/segment), in-app + email, scheduling, official vs recreational separation (official needs extra permission and ignores opt-outs), delivery tracking, read receipts, outbox with retry, editable templates, candidate notification preferences.

### Phase 3 — quizzes, live sessions, games
- ✅ 11 question types with validation and server grading; question banks; Excel import + template; quizzes in 8 modes (classic, speed, team, survival, knockout, mystery, boss, practice); randomised questions/options; speed and streak bonuses.
- ✅ Live host console: lobby, join code, connected players, start, reveal, leaderboard, next, pause/resume, extend time, remove participants, end, podium; projector screen; answers never sent to clients before reveal; one answer per question enforced by a unique index.
- ✅ Self-paced attempts with server-side time limit, review and explanations.
- ✅ Play Arena: featured, trending, recently played, categories, tournaments, personal stats, per-game leaderboards.
- ✅ Six playable built-in games: Memory Matrix, Reflex Rush, Word Warp, Logic Labyrinth (server-validated single-player), Trivia Clash (real-time multiplayer rooms), Cipher Squad (co-op code-breaking rooms).
- ✅ Game Integration Studio with three modes: external launch + manual result upload, allow-listed sandboxed embeds, fully integrated SDK (single-use launch tokens, HMAC-signed session exchange and result callbacks, timestamp window, nonce replay protection, idempotent `externalId`, max-score guard, daily XP cap, no PII shared). Node SDK helper in `/sdk`.

### Phase 4 — gamification
- ✅ Append-only XP and HexaCoin ledgers with unique idempotency keys; atomic, non-negative coin balance updates; configurable levels (Rookie → HexaImmortal); daily streak.
- ✅ 17 achievement criteria types, custom achievements, manual awards.
- ✅ Leaderboards: global, weekly, monthly, season, house (normalised per member), college, batch, teammates, per game; opt-out privacy.
- ✅ Houses: create/rename/recolour/disable, balanced auto-assignment, member counts, rankings, house community.
- ✅ Missions: daily/weekly/community/team/learning/hidden/multi-stage/seasonal/surprise; hashed answers; clue-unlocked hidden trails; first-N surprise drops with countdowns and broadcast.
- ✅ Seasons: storyline, dates, tiers, finale activity, visual tier journey, tier-up notifications; lifetime achievements persist.
- ✅ Rewards Vault: categories, stock, per-user limits, level eligibility, expiry, approval workflow, fulfilment tracking, refunds on rejection/cancellation, budget value tracking, owned cosmetics applied to profiles.

### Phase 5 — community, learning, evaluation
- ✅ Spaces per general/batch/college/house/interest/event/team with access rules; threads, replies, polls, reactions, mentions; recruit posts; Find My Squad matching.
- ✅ Automatic masking of emails/phone numbers, blocked words, post rate limits, report/block, moderation queue (remove/restore/lock/pin/restrict), audit trail.
- ✅ Learning Hub: pathways, resources (links, videos, files, exercises), completion XP.
- ✅ Submissions (text, GitHub/video/slides/URL links, file upload with type sniffing); rubric builder; evaluator scoring with drafts; consolidation; publication.
- ✅ Digital Segue Passport with PDF download; printable certificates; clear separation of participation badges from verified competencies.

### Phase 6 — analytics, AI, controls
- ✅ Engagement intelligence: activation funnel, daily actives, actions, weekly retention cohorts, participation by batch/college/track/house, activity popularity and conversion, learning completion, email delivery and read rates, expenditure — all filterable; engagement segments that launch targeted campaigns; candidate timelines. No attrition predictions.
- ✅ AI Engagement Studio: 10 content kinds, configurable OpenAI-compatible provider, offline generator when no key, editable JSON preview, mandatory approval, one-click import into question banks/rubrics/announcements/missions; only the brief is sent.
- ✅ Budgets & expenses, feedback dashboard, Excel reports (engagement, activities, leaderboards, ledgers), admin users, permission matrix, audit logs, platform settings, data retention purge, demo reset.

### Phase 7 — testing, hardening, docs
- ✅ Security headers, CSRF origin check, rate limiting, upload validation by extension + MIME + magic bytes, signed file URLs, secrets never shown in lists.
- ✅ PWA: manifest, icons, service worker with offline page and cached Learning/Passport pages; API responses never cached.
- ✅ Docs, templates, SDK, Docker files.

## Pending functionality

| Item | Notes |
|---|---|
| ⏳ Private messaging between candidates | Brief says off by default. Not built — no toggle is shown so nobody expects it to work. |
| ⏳ Browser push notifications | In-app and email notifications work; Web Push needs VAPID keys and a subscription store. |
| ⏳ S3-compatible storage adapter | `STORAGE_DRIVER=s3` currently returns a clear error. DB storage works. |
| ⏳ Customisable admin dashboards | Dashboards are fixed layouts with filters and drill-down links. |
| ⏳ Auto-recurring daily/weekly missions | Missions have time windows; admins create the next one. |
| ⏳ Dedicated auction / escape-room engines | These activity types work as containers (registration, teams, scoring, clue missions); full engines like HexaAuction connect through the Game Studio. |

## Known limitations

- **Live scale:** 1-second polling is comfortable for a few hundred concurrent players per session. For 1,000+ simultaneous players, add a realtime provider (Pusher/Ably/Supabase Realtime) — the session state API already returns everything a push payload needs.
- **Scheduled jobs** run every 5 minutes, so reminders and scheduled announcements can be up to 5 minutes late.
- **Bulk email** is sent inline during import. With a real SMTP server, very large imports (thousands of rows) may approach the function time limit (`maxDuration` 300 s); split large files or move sending to a queue.
- **Data deletion** anonymises a candidate (personal fields removed, contributions kept as "Deleted candidate") rather than hard-deleting ledger rows, to keep aggregate integrity.
- **AI provider** has only been exercised with the offline generator in this environment (no API key available).
- **ESLint** isn't configured; TypeScript strict mode and the build are clean.
- **UI tests:** end-to-end tests drive the HTTP API; the UI was verified with browser screenshots, not automated click-through tests.

## Database migrations

| Migration | Contents |
|---|---|
| `20261211085916_init` | Full schema |
| `20261211090929_community_restrict` | `communityRestrictedUntil`, `ownedItems` on candidate profiles |

## API endpoints

102 route files — full table in [docs/API.md](docs/API.md).

## Test results

`npm test` (11 Dec 2026), against Postgres 16 and a production build:

| Suite | Tests | Result |
|---|---|---|
| Unit — quiz grading, scoring, question validation, answer secrecy | 7 | ✅ |
| Unit — JWT/HMAC, codes, passwords, PII masking, CSV parsing, audience matching, game anti-cheat, levels | 9 | ✅ |
| Integration — XP exactly-once under 8 concurrent calls; coins never negative under concurrent spends; limited stock never oversold | 3 | ✅ |
| E2E A — Excel upload → validate → fix → create → invite → activate → welcome → dashboard (plus re-upload updates) | 1 | ✅ |
| E2E B — quiz → activity → register → lobby → join (unregistered blocked) → answer → reveal → rank → publish → rewards | 1 | ✅ |
| E2E C — register integrated game → launch token → signed exchange → signed result → replay/duplicate/over-max rejected → rewards → manual import | 1 | ✅ |
| E2E D — pitch → submissions → evaluator scoring (unassigned blocked) → consolidate → publish → ranks + certificates | 1 | ✅ |
| E2E E — redeem → inventory → approval → fulfilment → rejection refund → insufficient coins | 1 | ✅ |
| E2E F — inactive segment → targeted announcement → delivery → cron-scheduled send → candidate returns → read receipt → segment updates | 1 | ✅ |
| E2E G — candidate/host/evaluator permission boundaries, unauthenticated access, CSRF, login rate limiting | 1 | ✅ |

Bugs found by the tests and fixed: CSV header aliases with punctuation (e.g. "E-mail") weren't auto-mapped; game plays launched from an event weren't linked to that event's attendance and scores.

## External integration requirements

See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md#credentials-and-approvals-checklist): Postgres, SMTP sender, cron secret, optional LLM key, optional S3 bucket, game developer secrets, and Hexaware approvals for sender domain and candidate data processing.
