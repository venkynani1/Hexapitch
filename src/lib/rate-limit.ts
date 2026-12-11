import { prisma } from "./db";
import { tooMany } from "./errors";

/** Fixed-window limiter backed by Postgres so it works across serverless instances. */
export async function rateLimit(key: string, limit: number, windowSec: number) {
  const now = new Date();
  const rows = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart") VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" < ${new Date(now.getTime() - windowSec * 1000)} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < ${new Date(now.getTime() - windowSec * 1000)} THEN ${now} ELSE "RateLimit"."windowStart" END
    RETURNING "count"`;
  if (rows[0]?.count > limit) throw tooMany();
}
