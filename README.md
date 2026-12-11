# HexaVerse | Segue Edition

**Your journey begins before Day One.**

HexaVerse is a pre-onboarding engagement, learning, gaming and community platform for Hexaware Segue candidates who are waiting to join. Candidates play live quizzes and arena games, take on missions and challenges, earn XP and HexaCoins for their house, meet their batch, and build a Digital Segue Passport. The engagement team runs everything — candidates, activities, games, quizzes, rewards, communications and analytics — from one admin portal.

> Scope: Segue candidates only. Employee modules (HRMS, payroll, attendance, project allocation, performance) are intentionally out of scope. Engagement data is recreational and is never used for offer, onboarding or hiring decisions.

## Stack

Next.js 15 (App Router, React 19, TypeScript) · Tailwind CSS · Framer Motion · Recharts · PostgreSQL + Prisma · ExcelJS · pdf-lib · Nodemailer · Vitest

It is a single full-stack Next.js app designed to deploy to **Vercel** with any managed Postgres (Neon, Supabase, Vercel Postgres) and to run locally with `npm run dev` — no Docker or admin rights required. See [PROGRESS.md](PROGRESS.md#architecture-decisions) for why this differs from the NestJS/Redis/Socket.IO stack in the original brief.

## Quick start (local)

Requirements: Node 20+ and a PostgreSQL 14+ database you can connect to (a free Neon or Supabase database works if you can't install Postgres locally).

```bash
npm install
cp .env.example .env          # set DATABASE_URL and DIRECT_URL
npx prisma migrate deploy     # create tables
npm run db:seed               # fictional demo data (200 candidates, events, quizzes, history)
npm run dev                   # http://localhost:3000
```

On the sign-in page, use the **Demo environment** buttons (enabled only when `DEMO_MODE=true`) or sign in with any demo email and the password `Demo@12345` (`DEMO_PASSWORD`).

| Role | Email |
|---|---|
| Super Admin | superadmin@hexaverse.demo |
| Engagement Admin | engagement@hexaverse.demo |
| Event Host | host@hexaverse.demo |
| Evaluator | evaluator@hexaverse.demo, evaluator2@hexaverse.demo |
| Candidate | demo.candidate@hexaverse.demo |

All demo people, colleges and emails are fictional and flagged `isDemo`. Reset everything from **Admin → Platform settings → Reset demo data** (Super Admin, demo mode only, refuses if real candidates exist) or `npm run db:reset-demo`.

Without SMTP configured, every email (activation links included) is written to **Admin → Communications → Email log & outbox**, so you can complete the full onboarding flow locally.

## Documentation

| Document | Contents |
|---|---|
| [PROGRESS.md](PROGRESS.md) | What's built, what's pending, migrations, test results, known limitations |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel + Postgres deployment, environment variables, cron, backups |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) | Running HexaVerse as an admin, host or evaluator |
| [docs/CANDIDATE_GUIDE.md](docs/CANDIDATE_GUIDE.md) | What candidates see and can do |
| [docs/API.md](docs/API.md) | All 100+ API endpoints with their access rules |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Game SDK contract, external services and the credentials they need |
| [docs/SECURITY.md](docs/SECURITY.md) | Security and privacy controls, data retention, backup and recovery |
| [docs/TESTING.md](docs/TESTING.md) | Running unit, integration and end-to-end tests |
| [templates/](templates) | Excel upload templates and the default email templates |
| [sdk/](sdk) | Node helper for games integrating through the Game SDK |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run db:migrate` | Create a new migration from schema changes (development) |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:seed` | Load demo data into an empty database |
| `npm run db:reset-demo` | Wipe and reload demo data (refuses if real users exist) |
| `npm test` | Unit, integration and end-to-end tests (see docs/TESTING.md) |
| `npm run typecheck` | TypeScript check |
