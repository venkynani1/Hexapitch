# Testing

```bash
npm test             # all suites
npx vitest run tests/unit
npx vitest run tests/integration
npx vitest run tests/e2e
```

- **Unit** tests need nothing.
- **Integration** tests use `TEST_DATABASE_URL` (default `postgresql://hexa:hexa@localhost:5432/hexaverse_test`).
- **End-to-end** tests drive a running server over HTTP (`E2E_BASE_URL`, default `http://localhost:3100`) and read the same test database to pick up activation emails from the outbox.

## Preparing the end-to-end environment

```bash
export DATABASE_URL=postgresql://hexa:hexa@localhost:5432/hexaverse_test DIRECT_URL=$DATABASE_URL
npx prisma migrate deploy
DEMO_MODE=true npx tsx prisma/seed.ts --reset
npm run build
DEMO_MODE=true CRON_SECRET=e2e-cron APP_URL=http://localhost:3100 npx next start -p 3100 &
CRON_SECRET=e2e-cron npm test
```

Each run creates uniquely named candidates, so the suite can be re-run without reseeding. Clear the `RateLimit` table if you run it many times within five minutes (`DELETE FROM "RateLimit";`).

The workflows covered (A–G) are listed with results in [PROGRESS.md](../PROGRESS.md#test-results).
