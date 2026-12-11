import { z } from "zod";
import type { Mission } from "@prisma/client";
import { prisma } from "../db";
import { badRequest, conflict, notFound } from "../errors";
import { sha256 } from "../crypto";
import { grantRewards, awardAchievement } from "./gamification";
import { notify } from "./notify";
import { audit } from "../audit";
import type { Actor } from "../auth";

export const MISSION_TYPES = ["DAILY", "WEEKLY", "COMMUNITY", "TEAM", "LEARNING", "HIDDEN", "MULTI_STAGE", "SEASONAL", "SURPRISE"] as const;
export const STAGE_KINDS = { CODE: "Enter a secret code / answer", ACTIVITY: "Take part in an activity", LEARNING: "Complete a learning resource", QUIZ: "Finish a self-paced quiz", CLUE: "Find a hidden clue in HexaVerse", POST: "Post in the community", ACK: "Confirm completion" } as const;

export type Stage = { title: string; hint?: string; kind: keyof typeof STAGE_KINDS; answerHash?: string; refId?: string };

export const missionInput = z.object({
  title: z.string().min(3).max(100),
  description: z.string().min(5).max(2000),
  type: z.enum(MISSION_TYPES),
  hidden: z.boolean().default(false),
  stages: z.array(z.object({ title: z.string().min(1), hint: z.string().optional(), kind: z.enum(Object.keys(STAGE_KINDS) as [keyof typeof STAGE_KINDS]), answer: z.string().optional(), refId: z.string().optional(), answerHash: z.string().optional() })).min(1).max(10),
  startAt: z.string().optional().nullable(),
  endAt: z.string().optional().nullable(),
  xpReward: z.coerce.number().int().min(0).default(30),
  coinReward: z.coerce.number().int().min(0).default(10),
  achievementId: z.string().optional().nullable(),
  seasonId: z.string().optional().nullable(),
  maxCompletions: z.coerce.number().int().min(1).optional().nullable(),
  surpriseDrop: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const normaliseAnswer = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function missionData(i: z.infer<typeof missionInput>) {
  const stages: Stage[] = i.stages.map((s) => ({
    title: s.title, hint: s.hint, kind: s.kind, refId: s.refId,
    answerHash: s.kind === "CODE" || s.kind === "CLUE" ? (s.answer ? sha256(normaliseAnswer(s.answer)) : s.answerHash) : undefined,
  }));
  if (stages.some((s) => (s.kind === "CODE" || s.kind === "CLUE") && !s.answerHash)) throw badRequest("Code and clue stages need an answer");
  return { ...i, stages, startAt: i.startAt ? new Date(i.startAt) : null, endAt: i.endAt ? new Date(i.endAt) : null };
}

const live = (m: Mission) => m.active && (!m.startAt || m.startAt <= new Date()) && (!m.endAt || m.endAt >= new Date());

export async function missionsFor(userId: string) {
  const all = await prisma.mission.findMany({ where: { active: true }, include: { progress: { where: { userId } }, _count: { select: { progress: { where: { completedAt: { not: null } } } } } }, orderBy: { createdAt: "desc" } });
  return all
    .filter((m) => !m.hidden || m.progress.length) // hidden missions appear once discovered
    .map((m) => {
      const p = m.progress[0];
      const stages = (m.stages as Stage[]).map((s, i) => ({ title: s.title, hint: i <= (p?.stageIndex ?? 0) ? s.hint : undefined, kind: s.kind, refId: s.refId, done: p ? i < p.stageIndex || !!p.completedAt : false }));
      return {
        id: m.id, title: m.title, description: m.description, type: m.type, surpriseDrop: m.surpriseDrop, startAt: m.startAt, endAt: m.endAt,
        xpReward: m.xpReward, coinReward: m.coinReward, stages, stageIndex: p?.stageIndex ?? 0, completedAt: p?.completedAt ?? null,
        live: live(m), upcoming: !!m.startAt && m.startAt > new Date(), full: m.maxCompletions != null && m._count.progress >= m.maxCompletions, completions: m._count.progress,
      };
    });
}

async function verifyStage(stage: Stage, userId: string, answer?: string): Promise<boolean> {
  switch (stage.kind) {
    case "CODE": case "CLUE": return !!answer && sha256(normaliseAnswer(answer)) === stage.answerHash;
    case "ACK": return true;
    case "ACTIVITY": return !!(await prisma.registration.findFirst({ where: { userId, activityId: stage.refId, attendedAt: { not: null } } }));
    case "LEARNING": return !!(await prisma.resourceCompletion.findFirst({ where: { userId, resourceId: stage.refId } }));
    case "QUIZ": return !!(await prisma.quizAttempt.findFirst({ where: { userId, quizId: stage.refId, completedAt: { not: null } } }));
    case "POST": return (await prisma.thread.count({ where: { authorId: userId } })) + (await prisma.post.count({ where: { authorId: userId } })) > 0;
  }
}

export async function advanceMission(missionId: string, userId: string, answer?: string) {
  const m = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!m) throw notFound();
  if (!live(m)) throw badRequest(m.startAt && m.startAt > new Date() ? "This mission hasn't started yet" : "This mission has ended");
  const p = await prisma.missionProgress.findUnique({ where: { missionId_userId: { missionId, userId } } });
  if (p?.completedAt) throw conflict("Mission already completed");
  if (!p && m.maxCompletions != null) {
    const done = await prisma.missionProgress.count({ where: { missionId, completedAt: { not: null } } });
    if (done >= m.maxCompletions) throw conflict("All spots for this drop have been claimed");
  }
  const stages = m.stages as Stage[];
  const idx = p?.stageIndex ?? 0;
  const ok = await verifyStage(stages[idx], userId, answer);
  if (!ok) return { correct: false, stageIndex: idx };
  const next = idx + 1;
  const completed = next >= stages.length;
  await prisma.missionProgress.upsert({
    where: { missionId_userId: { missionId, userId } },
    create: { missionId, userId, stageIndex: next, completedAt: completed ? new Date() : null },
    update: { stageIndex: next, completedAt: completed ? new Date() : null },
  });
  if (completed) {
    await grantRewards({ userId, xp: m.xpReward, coins: m.coinReward, reason: `Mission: ${m.title}`, sourceType: "MISSION", sourceId: m.id, key: `mission:${m.id}:${userId}` });
    if (m.achievementId) await awardAchievement(userId, m.achievementId, m.id);
    await notify(userId, { kind: "MISSION", title: `Mission complete: ${m.title}`, body: `+${m.xpReward} XP, +${m.coinReward} HexaCoins`, link: "/app/missions" });
  }
  return { correct: true, stageIndex: next, completed };
}

/** Clues hidden around the platform unlock hidden missions whose first stage is a CLUE with that answer. */
export async function submitClue(userId: string, clue: string) {
  const hash = sha256(normaliseAnswer(clue));
  const missions = await prisma.mission.findMany({ where: { active: true } });
  const hits = missions.filter((m) => live(m) && (m.stages as Stage[])[0]?.kind === "CLUE" && (m.stages as Stage[])[0].answerHash === hash);
  const found: string[] = [];
  for (const m of hits) {
    const p = await prisma.missionProgress.findUnique({ where: { missionId_userId: { missionId: m.id, userId } } });
    if (p) continue;
    const r = await advanceMission(m.id, userId, clue);
    if (r.correct) found.push(m.title);
  }
  return { found };
}

export async function launchSurpriseDrop(missionId: string, actor: Actor) {
  const m = await prisma.mission.findUniqueOrThrow({ where: { id: missionId } });
  const users = await prisma.user.findMany({ where: { role: "CANDIDATE", status: "ACTIVE" }, select: { id: true } });
  await notify(users.map((u) => u.id), { kind: "MISSION", title: `⚡ Surprise drop: ${m.title}`, body: m.endAt ? `Live until ${m.endAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}${m.maxCompletions ? ` · first ${m.maxCompletions} only` : ""}` : undefined, link: "/app/missions" });
  await audit(actor.id, "mission.drop", "Mission", missionId, { notified: users.length });
  return { notified: users.length };
}
