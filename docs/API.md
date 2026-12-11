# HexaVerse API reference

All endpoints are JSON REST routes under `/api`, implemented as Next.js route handlers. Business logic lives in `src/lib/services/*` so every route is a thin, validated wrapper.

## Conventions

- **Auth:** an `hv_session` HttpOnly, SameSite=Lax cookie issued by `/api/auth/login`, `/api/auth/activate` or `/api/auth/demo`. Session tokens are stored hashed (SHA-256) and can be revoked.
- **Authorisation:** every admin route declares the permission(s) it needs (`perm:` below). Permissions are re-resolved from the database on every request, so role changes apply immediately. Hosts and evaluators are additionally checked against their assignment to the specific activity.
- **CSRF:** state-changing requests with a browser `Origin` header from another site are rejected (403), on top of SameSite cookies.
- **Validation:** request bodies are validated with Zod. Errors return `{ error, code, details? }` with status 400 (validation), 401, 403, 404, 409 (conflict / duplicate / insufficient coins), 423 (locked) or 429 (rate limited).
- **Idempotency:** XP and HexaCoin movements are written to append-only ledgers with unique idempotency keys. Retried requests never double-award.
- **Pagination & exports:** admin lists paginate server-side; Excel exports are streamed `.xlsx` files.

## Endpoints

| Path | Methods | Access |
|---|---|---|
| `/api/activities/:id/attempt` | POST | role: CANDIDATE |
| `/api/activities/:id/feedback` | POST | role: CANDIDATE |
| `/api/activities/:id/join-quiz` | POST | role: CANDIDATE |
| `/api/activities/:id/register` | POST, DELETE | role: CANDIDATE |
| `/api/activities/:id/submission` | POST | role: CANDIDATE |
| `/api/activities/:id/teams` | POST | role: CANDIDATE |
| `/api/admin/activities` | POST | perm: activities.manage |
| `/api/admin/activities/:id` | PATCH, DELETE | perm: activities.manage |
| `/api/admin/activities/:id/attendance` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/duplicate` | POST | perm: activities.manage |
| `/api/admin/activities/:id/export` | GET | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/game-results` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/quiz-session` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/registrations` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/scores` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/status` | POST | perm: activities.manage, activities.host |
| `/api/admin/activities/:id/waitlist` | POST | perm: activities.manage |
| `/api/admin/admins` | POST | perm: admins.manage |
| `/api/admin/admins/:id` | POST | perm: admins.manage |
| `/api/admin/ai` | POST | perm: ai.use |
| `/api/admin/ai/:id` | POST | perm: ai.use |
| `/api/admin/announcements` | POST | perm: communications.send |
| `/api/admin/announcements/:id/cancel` | POST | perm: communications.send |
| `/api/admin/announcements/:id/send` | POST | perm: communications.send |
| `/api/admin/announcements/preview` | POST | perm: communications.send |
| `/api/admin/banks/:id/import` | POST | perm: quizzes.manage |
| `/api/admin/candidates/:id` | PATCH | perm: candidates.manage, candidates.status |
| `/api/admin/candidates/:id/actions` | GET, POST | perm: candidates.manage |
| `/api/admin/candidates/bulk` | POST | perm: candidates.manage |
| `/api/admin/candidates/export` | GET | perm: candidates.view |
| `/api/admin/candidates/resolve` | POST | perm: activities.manage, communications.send |
| `/api/admin/crud/:entity` | POST | signed-in |
| `/api/admin/crud/:entity/:id` | PATCH, DELETE | signed-in |
| `/api/admin/demo-reset` | POST | perm: settings.manage |
| `/api/admin/emails/:id/retry` | POST | perm: communications.send |
| `/api/admin/evaluations/:submissionId` | POST | perm: evaluations.score, evaluations.manage |
| `/api/admin/evaluations/consolidate/:activityId` | POST | perm: evaluations.manage |
| `/api/admin/games/:id/rotate-secret` | POST | perm: games.manage |
| `/api/admin/houses/rebalance` | POST | perm: houses.manage |
| `/api/admin/import` | POST | perm: candidates.manage |
| `/api/admin/import/:id/commit` | POST | perm: candidates.manage |
| `/api/admin/import/:id/report` | GET | perm: candidates.manage |
| `/api/admin/import/:id/validate` | POST | perm: candidates.manage |
| `/api/admin/import/template` | GET | perm: candidates.manage |
| `/api/admin/missions/:id/drop` | POST | perm: missions.manage |
| `/api/admin/moderation` | POST | perm: community.moderate |
| `/api/admin/permissions` | POST | perm: permissions.manage |
| `/api/admin/questions/template` | GET | perm: quizzes.manage |
| `/api/admin/quiz-sessions` | POST | perm: quizzes.manage |
| `/api/admin/quiz-sessions/:id/action` | POST | perm: activities.host, activities.manage, quizzes.manage |
| `/api/admin/quiz-sessions/:id/remove` | POST | perm: activities.host, activities.manage |
| `/api/admin/quizzes` | POST | perm: quizzes.manage |
| `/api/admin/quizzes/:id` | PATCH, DELETE | perm: quizzes.manage |
| `/api/admin/quizzes/:id/export` | GET | perm: quizzes.manage |
| `/api/admin/redemptions/:id` | POST | perm: rewards.approve |
| `/api/admin/reports/activities` | GET | perm: analytics.view |
| `/api/admin/reports/engagement` | GET | perm: analytics.view |
| `/api/admin/reports/leaderboard` | GET | perm: analytics.view |
| `/api/admin/reports/ledger` | GET | perm: analytics.view |
| `/api/admin/retention` | POST | perm: settings.manage |
| `/api/admin/search` | GET | role: SUPER_ADMIN, ENGAGEMENT_ADMIN, EVENT_HOST, EVALUATOR |
| `/api/admin/settings` | POST | perm: settings.manage |
| `/api/auth/activate` | POST | public |
| `/api/auth/change-password` | POST | signed-in |
| `/api/auth/demo` | POST | public |
| `/api/auth/forgot` | POST | public |
| `/api/auth/login` | POST | public |
| `/api/auth/logout` | POST | public |
| `/api/auth/reset` | POST | public |
| `/api/community/block` | POST | signed-in |
| `/api/community/react` | POST | signed-in |
| `/api/community/report` | POST | signed-in |
| `/api/community/threads` | POST | signed-in |
| `/api/community/threads/:id/posts` | POST | signed-in |
| `/api/community/vote` | POST | signed-in |
| `/api/cron` | GET | Bearer CRON_SECRET |
| `/api/files` | POST | signed-in |
| `/api/files/:id` | GET | signed URL + session |
| `/api/games/:slug/launch` | POST | role: CANDIDATE |
| `/api/games/:slug/play` | POST | role: CANDIDATE |
| `/api/games/:slug/result` | POST | role: CANDIDATE |
| `/api/games/:slug/rooms` | POST | role: CANDIDATE |
| `/api/games/rooms/:code` | GET, POST | role: CANDIDATE |
| `/api/learning/:id/complete` | POST | role: CANDIDATE |
| `/api/me/delete-request` | POST | role: CANDIDATE |
| `/api/me/export` | GET | role: CANDIDATE |
| `/api/me/notifications` | POST | signed-in |
| `/api/me/passport` | GET | role: CANDIDATE |
| `/api/me/profile` | PATCH | role: CANDIDATE |
| `/api/me/welcome` | POST | role: CANDIDATE |
| `/api/missions/advance` | POST | role: CANDIDATE |
| `/api/missions/clue` | POST | role: CANDIDATE |
| `/api/quiz/attempts/:id` | POST | role: CANDIDATE |
| `/api/quiz/join` | POST | role: CANDIDATE |
| `/api/quiz/sessions/:id/answer` | POST | role: CANDIDATE |
| `/api/quiz/sessions/:id/state` | GET | signed-in |
| `/api/redemptions/:id/cancel` | POST | role: CANDIDATE |
| `/api/rewards/:id/redeem` | POST | role: CANDIDATE |
| `/api/sdk/v1/results` | POST | HMAC-signed (game server) |
| `/api/sdk/v1/session` | POST | HMAC-signed (game server) |
| `/api/teams/:id/leave` | POST | role: CANDIDATE |
| `/api/teams/join` | POST | role: CANDIDATE |
`/api/admin/crud/:entity` is a whitelisted generic CRUD layer. Entities: `house, season, reward, game, achievement, pathway, resource, rubric, budget, expense, template, group, bank, question, mission, community, batch, college, track`. Each entity has its own Zod schema, transform, permission and delete policy (`src/lib/services/crud.ts`); anything not in the registry returns 404.

## Game SDK

See [INTEGRATIONS.md](INTEGRATIONS.md#game-sdk) for the signed request format, and `sdk/hexaverse-game-sdk.mjs` for a ready-to-use Node helper.

## Live sessions (polling)

Live quizzes and multiplayer rooms are server-authoritative and polled once per second (`GET /api/quiz/sessions/:id/state`, `GET /api/games/rooms/:code`). Timers are computed from server timestamps; the client only renders a countdown corrected by the server clock. Question expiry is applied lazily on the next poll, so no background worker is needed. This was chosen over Socket.IO so the app runs on Vercel's serverless platform — see [PROGRESS.md](../PROGRESS.md#architecture-decisions).
