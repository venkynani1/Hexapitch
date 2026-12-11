# Security and privacy

## Authentication & sessions
- No public sign-up. Accounts are created by authorised admins via import or invitation.
- Passwords hashed with bcrypt (cost 11); minimum 10 characters with upper, lower case and a number.
- Activation/reset links: 256-bit random tokens, stored as SHA-256 hashes, single-use, expire after `INVITE_TTL_HOURS` (72), previous links revoked when a new one is sent.
- Optional temporary-password mode emails the password only to the candidate (never shown to admins) and forces a change at first sign-in.
- Sessions: random tokens stored hashed, HttpOnly + SameSite=Lax + Secure (production) cookies, server-side expiry and revocation (on password change, deactivation, or by admins).
- Account lockout after configurable failed sign-ins; account expiry dates.

## Authorisation
- Role-based permissions resolved from the database on **every** request; per-user grant/deny overrides.
- Hosts and evaluators are checked against their assignment to the specific activity, not just their role.
- Candidates can only see activities whose audience they match, and communities they belong to.
- The generic admin CRUD layer is a whitelist with per-entity schema, permission and delete policy.

## Request protection
- Zod validation on every request body; Prisma parameterised queries only.
- CSRF: cross-origin state-changing requests are rejected in addition to SameSite cookies.
- Postgres-backed rate limits on sign-in (per IP and per email), activation, password reset, quiz joins, uploads, missions, redemptions, reports, posting, AI generation.
- Security headers: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`; `X-Powered-By` removed.
- File uploads: extension, MIME and magic-byte checks, size limit, sanitised names, stored privately, downloaded only through short-lived HMAC-signed URLs plus a session, served as attachments with `nosniff`.
- Webhooks/SDK: HMAC-SHA256 signatures with constant-time comparison, 5-minute timestamp window, single-use nonces (replay protection), single-use launch tokens.
- Embeds only for allow-listed `https` origins, in a sandboxed iframe with `no-referrer`.

## Integrity of rewards and scores
- XP and HexaCoins are append-only ledgers with unique idempotency keys; coin spending uses an atomic conditional update so balances can't go negative; limited stock can't be oversold (tested under concurrency).
- Quiz timers and scoring are server-authoritative; correct answers are never sent before reveal; one answer per question is enforced by a database constraint.
- Built-in game scores are recalculated or plausibility-checked on the server from single-use signed play tokens.

## Privacy
- Candidate email and phone numbers never appear on leaderboards, community profiles, or in data sent to games or AI providers. Contact details typed into posts are masked.
- Consent: candidates accept a configurable privacy notice at activation (timestamp stored).
- Candidates can download their data and request deletion; Super Admins anonymise accounts.
- Retention: Platform settings → apply retention purges engagement events and email bodies older than the configured period.
- Recreational engagement data is kept separate from formal assessments and never changes onboarding status or offer eligibility; segments describe engagement only — no attrition predictions.
- Demo data is fictional and flagged `isDemo`; demo sign-in and reset only work with `DEMO_MODE=true`, and reset refuses to run if any non-demo account exists.

## Audit
Every administrative action (imports, status changes, account actions, permission changes, reward adjustments, moderation, communications, settings, exports, AI approvals) is written to the audit log with actor, subject and details.

## Backup & recovery
See [DEPLOYMENT.md](DEPLOYMENT.md#7-backups-and-recovery).
