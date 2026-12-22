# Deployment guide

HexaVerse is a standard Next.js 15 app with a PostgreSQL database. The recommended setup is **Vercel + a managed Postgres** (Neon, Supabase or Vercel Postgres).

## 1. Database

Create a Postgres 14+ database. With a connection pooler (Neon, Supabase), set:

- `DATABASE_URL` — the **pooled** connection string (add `?pgbouncer=true&connection_limit=1` for PgBouncer poolers)
- `DIRECT_URL` — the **direct** (non-pooled) connection string, used for migrations

## 2. Vercel project

1. Import the GitHub repository into Vercel (framework preset: Next.js; default install and build commands).
2. Add the environment variables below for Production (and Preview if you use it).
3. Deploy. The build runs `prisma generate && next build`.
4. Apply migrations once from your machine or a CI step: `DATABASE_URL=… DIRECT_URL=… npx prisma migrate deploy`.
5. Create the first Super Admin (see below).

`vercel.json` registers a daily cron job (the Hobby-plan limit) that calls `/api/cron`; on Pro you can change it to `*/5 * * * *`. Normal site traffic also runs the same scheduled work at most every 5 minutes, so reminders and scheduled announcements stay timely either way. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically when `CRON_SECRET` is set.

## 3. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Yes | Postgres connections |
| `APP_URL` | Yes | Public URL, used in emails and the SDK docs (e.g. `https://hexaverse.vercel.app`) |
| `APP_SECRET` | Yes | 32+ random characters; signs launch tokens and file URLs. Rotating it invalidates outstanding launch tokens and file links. |
| `CRON_SECRET` | Yes | Protects `/api/cron` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | For real email | Without them, emails go to the in-app Outbox |
| `DEMO_MODE` | No | `true` enables demo sign-in and demo reset. **Never enable with real candidate data.** |
| `DEMO_PASSWORD` | No | Password for seeded demo accounts |
| `SESSION_DAYS`, `INVITE_TTL_HOURS`, `MAX_UPLOAD_MB` | No | Defaults 7 / 72 / 10 |
| `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL` | No | OpenAI-compatible chat completions endpoint for the AI Studio |
| `STORAGE_DRIVER` | No | `db` (default). `s3` is reserved for the pending S3 adapter. |

Generate secrets with `openssl rand -base64 48` or `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"`.

## 4. First Super Admin (production)

Production databases start empty. Create the first Super Admin from your machine (with the production `DATABASE_URL` and `APP_URL` in your environment):

```bash
npm run admin:create -- you@hexaware.com "Your Name"
```

It prints a single-use activation link (valid 24 hours). Open it, set a password, and invite other admins from **Admin users**. Default email templates and role permissions apply automatically; save **Permissions** once to store them in the database.

## 5. Demo / staging environment

For a demo deployment, set `DEMO_MODE=true` and either run `npm run db:seed` against its database or, once deployed, call `POST /api/cron/seed` with `Authorization: Bearer $CRON_SECRET` (runs next to the database; refuses if any non-demo account exists). Keep demo and production databases separate.

## 6. Local development without admin rights

Everything runs with `npm install` and `npm run dev`. If you can't install Postgres, use a free hosted database (Neon or Supabase) and put its URLs in `.env`. Docker Compose (`docker-compose.yml`) is provided for machines that have Docker; it also starts Mailpit so you can read emails at http://localhost:8025.

## 7. Backups and recovery

- Turn on the provider's automated backups / point-in-time recovery (Neon and Supabase both support this).
- Before migrations, take a manual snapshot.
- Logical backup: `pg_dump "$DIRECT_URL" -Fc -f hexaverse-$(date +%F).dump`; restore with `pg_restore -d "$DIRECT_URL" --clean hexaverse-YYYY-MM-DD.dump`.
- Ledgers (`XpTransaction`, `CoinTransaction`) are append-only, so balances can be rebuilt from them if a cached total is ever wrong: `UPDATE "CandidateProfile" p SET xp = COALESCE((SELECT SUM(amount) FROM "XpTransaction" t WHERE t."userId" = p."userId"), 0);` (and likewise for coins).

## 8. Scaling notes

- Live quizzes poll once per second. A few hundred concurrent players per session is comfortable on Vercel Pro; beyond that, add a realtime provider (see PROGRESS.md).
- Large imports send activation emails inline. For thousands of candidates with real SMTP, import in batches of ~1,000.
