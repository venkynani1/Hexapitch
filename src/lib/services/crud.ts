import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import type { Permission } from "../permissions";
import { badRequest, notFound } from "../errors";
import { slugify } from "../utils";
import { newWebhookSecret } from "./games";
import { missionInput, missionData } from "./missions";
import { questionInput, normaliseQuestion } from "./quiz";

const optStr = z.string().trim().max(2000).optional().nullable().transform((v) => (v === "" ? null : v));
const optUrl = z.string().trim().max(1000).optional().nullable().transform((v) => (v ? v : null)).refine((v) => !v || /^https?:\/\//.test(v) || v.startsWith("/"), "Must be a URL");
const date = z.string().optional().nullable().transform((v) => (v ? new Date(v) : null));
const int = (min = 0) => z.coerce.number().int().min(min);

type Entity = {
  model: string;
  perm: Permission;
  schema: z.ZodTypeAny;
  transform?: (d: Record<string, unknown>, existing?: Record<string, unknown>) => Record<string, unknown> | Promise<Record<string, unknown>>;
  deletable?: boolean;
  label: string;
};

export const ENTITIES: Record<string, Entity> = {
  house: {
    model: "house", perm: "houses.manage", label: "House",
    schema: z.object({ name: z.string().trim().min(2).max(30), color: z.string().regex(/^#[0-9a-f]{6}$/i), accent: optStr, motto: optStr, logo: optUrl, banner: optUrl, active: z.boolean().default(true) }),
    transform: (d) => ({ ...d, slug: slugify(String(d.name)) }),
  },
  season: {
    model: "season", perm: "seasons.manage", label: "Season", deletable: true,
    schema: z.object({ name: z.string().min(2).max(60), theme: optStr, storyline: optStr, startAt: z.string(), endAt: z.string(), finaleActivityId: optStr, active: z.boolean().default(true), tiers: z.array(z.object({ tier: int(1), points: int(0), reward: z.string().min(1) })).min(1) }),
    transform: (d) => {
      const s = new Date(String(d.startAt)), e = new Date(String(d.endAt));
      if (e <= s) throw badRequest("Season must end after it starts");
      return { ...d, startAt: s, endAt: e };
    },
  },
  reward: {
    model: "reward", perm: "rewards.manage", label: "Reward",
    schema: z.object({ name: z.string().min(2).max(80), description: z.string().min(2).max(500), image: optUrl, category: z.enum(["AVATAR", "THEME", "COLLECTIBLE", "BADGE", "PRIVILEGE", "GOODIE", "VOUCHER"]), cost: int(1), quantity: z.coerce.number().int().min(0).optional().nullable(), perUserLimit: int(1).default(1), expiresAt: date, requiresApproval: z.boolean().default(false), unitValue: z.coerce.number().min(0).default(0), active: z.boolean().default(true), minLevel: z.coerce.number().int().min(0).optional().nullable() }),
    transform: (d) => {
      const { minLevel, ...rest } = d;
      if (["GOODIE", "VOUCHER"].includes(String(d.category)) && !d.requiresApproval) throw badRequest("Physical rewards and vouchers need admin approval");
      return { ...rest, quantity: d.quantity === "" ? null : d.quantity, eligibility: minLevel ? { minLevel } : {} };
    },
  },
  game: {
    model: "game", perm: "games.manage", label: "Game",
    schema: z.object({ name: z.string().min(2).max(60), tagline: optStr, description: z.string().min(5).max(3000), thumbnail: optUrl, banner: optUrl, category: z.string().min(2).max(30), integrationMode: z.enum(["EXTERNAL", "EMBED", "INTEGRATED", "BUILTIN"]), url: optUrl, allowedOrigin: optUrl, minPlayers: int(1), maxPlayers: int(1), instructions: optStr, xpPerPlay: int(0), coinsPerPlay: int(0), dailyRewardCap: int(0), featured: z.boolean().default(false), active: z.boolean().default(true), maxScore: z.coerce.number().int().min(1).optional().nullable(), higherIsBetter: z.boolean().default(true) }),
    transform: (d, existing) => {
      const { maxScore, higherIsBetter, ...rest } = d;
      if (!existing && d.integrationMode === "BUILTIN") throw badRequest("Built-in games ship with the platform. Register external games with another mode.");
      if (d.integrationMode !== "BUILTIN" && !d.url) throw badRequest("Game URL is required");
      if (d.integrationMode === "EMBED" && !d.allowedOrigin) throw badRequest("Embedded games need an allow-listed origin");
      if (Number(d.minPlayers) > Number(d.maxPlayers)) throw badRequest("Min players cannot exceed max players");
      const out: Record<string, unknown> = { ...rest, scoring: { higherIsBetter, maxScore: maxScore || undefined } };
      if (!existing) { out.slug = slugify(String(d.name)); if (d.integrationMode === "INTEGRATED") out.webhookSecret = newWebhookSecret(); }
      if (existing && existing.integrationMode === "BUILTIN") { delete out.integrationMode; delete out.url; }
      return out;
    },
  },
  achievement: {
    model: "achievement", perm: "missions.manage", label: "Achievement",
    schema: z.object({ key: z.string().regex(/^[a-z0-9_]{3,40}$/, "lowercase letters, numbers and _"), name: z.string().min(2).max(60), description: z.string().min(2).max(300), icon: z.string().default("trophy"), rarity: z.enum(["COMMON", "RARE", "EPIC", "LEGENDARY"]), criteriaType: z.string(), threshold: int(1).default(1), xpBonus: int(0), coinBonus: int(0), active: z.boolean().default(true) }),
    transform: (d) => { const { criteriaType, threshold, ...rest } = d; return { ...rest, criteria: { type: criteriaType, threshold } }; },
  },
  pathway: { model: "learningPathway", perm: "learning.manage", label: "Pathway", deletable: true, schema: z.object({ title: z.string().min(2).max(100), description: optStr, trackId: optStr }) },
  resource: {
    model: "learningResource", perm: "learning.manage", label: "Resource", deletable: true,
    schema: z.object({ title: z.string().min(2).max(140), description: optStr, kind: z.enum(["LINK", "VIDEO", "DOCUMENT", "PDF", "PRESENTATION", "EXERCISE", "REFERENCE"]), url: optUrl, fileId: optStr, topic: optStr, pathwayId: optStr, order: int(0).default(0), xpReward: int(0).default(5), published: z.boolean().default(true) }),
    transform: (d) => { if (!d.url && !d.fileId && d.kind !== "EXERCISE") throw badRequest("Add a link or upload a file"); return d; },
  },
  rubric: {
    model: "rubric", perm: "evaluations.manage", label: "Rubric",
    schema: z.object({ name: z.string().min(2).max(80), criteria: z.array(z.object({ key: z.string().regex(/^[a-z0-9_]+$/), label: z.string().min(1), max: int(1), weight: int(1) })).min(1).max(12) }),
  },
  budget: { model: "budget", perm: "budgets.manage", label: "Budget", deletable: true, schema: z.object({ name: z.string().min(2).max(80), category: z.enum(["EVENTS", "REWARDS", "GOODIES", "PLATFORM", "OTHER"]), amount: z.coerce.number().min(0), startDate: date, endDate: date }) },
  expense: { model: "expense", perm: "budgets.manage", label: "Expense", deletable: true, schema: z.object({ budgetId: z.string(), activityId: optStr, description: z.string().min(2).max(200), amount: z.coerce.number().min(0), spentAt: date }), transform: (d) => ({ ...d, spentAt: d.spentAt ?? new Date() }) },
  template: { model: "emailTemplate", perm: "communications.send", label: "Email template", schema: z.object({ key: z.string().regex(/^[a-z0-9_]+$/), name: z.string().min(2), category: z.enum(["OFFICIAL", "RECREATIONAL", "SYSTEM"]), subject: z.string().min(2).max(200), body: z.string().min(5).max(10000) }) },
  group: { model: "candidateGroup", perm: "groups.manage", label: "Group", deletable: true, schema: z.object({ name: z.string().min(2).max(60), description: optStr }) },
  bank: { model: "questionBank", perm: "quizzes.manage", label: "Question bank", deletable: true, schema: z.object({ name: z.string().min(2).max(80), description: optStr }) },
  question: { model: "question", perm: "quizzes.manage", label: "Question", deletable: true, schema: questionInput, transform: (d) => { const q = normaliseQuestion(d as never); return { ...q, options: q.options ?? null }; } },
  mission: { model: "mission", perm: "missions.manage", label: "Mission", deletable: true, schema: missionInput, transform: (d) => missionData(d as never) as unknown as Record<string, unknown> },
  community: { model: "community", perm: "community.moderate", label: "Community", schema: z.object({ name: z.string().min(2).max(60), description: optStr, kind: z.enum(["GENERAL", "INTEREST", "EVENT", "TEAM", "BATCH", "COLLEGE", "HOUSE"]), refId: optStr, archived: z.boolean().default(false) }), transform: (d, ex) => (ex ? d : { ...d, slug: `${String(d.kind).toLowerCase()}-${slugify(String(d.name))}` }) },
  batch: { model: "batch", perm: "candidates.manage", label: "Batch", schema: z.object({ name: z.string().min(2).max(80), startDate: date }) },
  college: { model: "college", perm: "candidates.manage", label: "College", schema: z.object({ name: z.string().min(2).max(120), city: optStr }) },
  track: { model: "track", perm: "candidates.manage", label: "Track", schema: z.object({ name: z.string().min(2).max(80) }) },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const delegate = (model: string) => (prisma as any)[model];

export async function crudCreate(entity: string, input: unknown) {
  const e = ENTITIES[entity];
  if (!e) throw notFound();
  const parsed = e.schema.parse(input) as Record<string, unknown>;
  const data = e.transform ? await e.transform(parsed) : parsed;
  return delegate(e.model).create({ data: data as Prisma.InputJsonValue });
}

export async function crudUpdate(entity: string, id: string, input: unknown) {
  const e = ENTITIES[entity];
  if (!e) throw notFound();
  const existing = await delegate(e.model).findUnique({ where: { id } });
  if (!existing) throw notFound();
  const parsed = e.schema.parse(input) as Record<string, unknown>;
  const data = e.transform ? await e.transform(parsed, existing) : parsed;
  if (entity === "house" || entity === "game") delete data.slug;
  return delegate(e.model).update({ where: { id }, data });
}

export async function crudDelete(entity: string, id: string) {
  const e = ENTITIES[entity];
  if (!e || !e.deletable) throw badRequest("This item can't be deleted — deactivate or archive it instead");
  try {
    return await delegate(e.model).delete({ where: { id } });
  } catch {
    throw badRequest("This item is in use and can't be deleted");
  }
}
