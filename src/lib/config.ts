import type { Prisma } from "@prisma/client";
import { prisma, type Tx } from "./db";

export const DEFAULT_CONFIG = {
  branding: {
    platformName: "HexaVerse",
    edition: "Segue Edition",
    tagline: "Your journey begins before Day One.",
    supportEmail: "segue-support@example.com",
  },
  levels: [
    { name: "Rookie", xp: 0 },
    { name: "Explorer", xp: 150 },
    { name: "Challenger", xp: 400 },
    { name: "Strategist", xp: 800 },
    { name: "Elite", xp: 1400 },
    { name: "Mastermind", xp: 2200 },
    { name: "Legend", xp: 3200 },
    { name: "HexaImmortal", xp: 4500 },
  ],
  community: {
    privateMessaging: false,
    postsPerMinute: 5,
    guidelines:
      "Be kind and respectful. No sharing of personal contact details. No spam, promotions or offensive content. Keep discussions relevant to Segue, learning and HexaVerse activities. Report anything that makes you uncomfortable.",
    blockedWords: ["spamword"],
  },
  engagement: { inactiveDays: 14, highlyEngagedEventsPerWeek: 4, welcomeXp: 50, welcomeCoins: 25, dailyStreakXp: 5 },
  houses: { normaliseScores: true, autoAssign: true },
  privacy: {
    consentText:
      "HexaVerse records your participation in optional engagement activities (logins, registrations, game and quiz scores) so the Segue engagement team can plan activities and send you relevant updates. Engagement data is recreational: it is never used for hiring, offer or onboarding decisions. You can request a copy or deletion of your data from your profile.",
    retentionDays: 365,
  },
  auth: { allowTempPasswords: false, maxFailedLogins: 6, lockMinutes: 15 },
  statusLabels: {
    INVITED: "Invited",
    ACCOUNT_ACTIVATED: "Account activated",
    AWAITING_ONBOARDING: "Awaiting onboarding",
    ONBOARDING_CONFIRMED: "Onboarding confirmed",
    ONBOARDED: "Onboarded",
    DEFERRED: "Deferred",
    WITHDRAWN: "Withdrawn",
    INACTIVE: "Inactive",
  } as Record<string, string>,
};

export type PlatformConfig = typeof DEFAULT_CONFIG;
export type ConfigKey = keyof PlatformConfig;

/** Inside a transaction, always pass `tx`: serverless instances hold one connection, so a second one would deadlock. */
export async function getConfig<K extends ConfigKey>(key: K, db: Tx = prisma): Promise<PlatformConfig[K]> {
  const row = await db.platformConfig.findUnique({ where: { key } });
  if (!row) return DEFAULT_CONFIG[key];
  const def = DEFAULT_CONFIG[key];
  return (Array.isArray(def) ? row.value : { ...(def as object), ...(row.value as object) }) as PlatformConfig[K];
}

export async function getAllConfig(): Promise<PlatformConfig> {
  const rows = await prisma.platformConfig.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_CONFIG };
  for (const r of rows) {
    const def = (DEFAULT_CONFIG as Record<string, unknown>)[r.key];
    if (def === undefined) continue;
    out[r.key] = Array.isArray(def) ? r.value : { ...(def as object), ...(r.value as object) };
  }
  return out as PlatformConfig;
}

export async function setConfig(key: ConfigKey, value: unknown) {
  await prisma.platformConfig.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue },
    update: { value: value as Prisma.InputJsonValue },
  });
}

export function levelFor(xp: number, levels = DEFAULT_CONFIG.levels) {
  let idx = 0;
  for (let i = 0; i < levels.length; i++) if (xp >= levels[i].xp) idx = i;
  const cur = levels[idx];
  const next = levels[idx + 1];
  const progress = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: idx + 1, name: cur.name, current: cur, next, progress: Math.max(0, Math.min(1, progress)) };
}
