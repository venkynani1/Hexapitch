import type { Community } from "@prisma/client";
import { prisma } from "../db";
import { badRequest, forbidden, notFound } from "../errors";
import { getConfig } from "../config";
import { rateLimit } from "../rate-limit";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { notify } from "./notify";
import { logEngagement } from "../engagement";
import { evaluateAchievements, awardXp } from "./gamification";

const PII = [/[\w.+-]+@[\w-]+\.[\w.]+/g, /(\+?\d[\d\s-]{8,}\d)/g];

/** Masks emails/phone numbers so contact details never leak into the community. */
export function sanitise(text: string, blocked: string[]) {
  let t = text.trim();
  for (const re of PII) t = t.replace(re, "[hidden]");
  for (const w of blocked) if (w) t = t.replace(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), "•••");
  return t;
}

export async function syncCommunities() {
  const ensure = (slug: string, name: string, kind: string, refId?: string, description?: string) =>
    prisma.community.upsert({ where: { slug }, create: { slug, name, kind, refId, description }, update: { name } });
  await ensure("general", "HexaVerse Lounge", "GENERAL", undefined, "Say hi, share wins and ask anything about Segue life.");
  for (const b of await prisma.batch.findMany()) await ensure(`batch-${b.id}`, b.name, "BATCH", b.id, `Everyone in ${b.name}.`);
  for (const c of await prisma.college.findMany()) await ensure(`college-${c.id}`, c.name, "COLLEGE", c.id, `Segue candidates from ${c.name}.`);
  for (const h of await prisma.house.findMany({ where: { active: true } })) await ensure(`house-${h.id}`, `House ${h.name}`, "HOUSE", h.id, h.motto ?? undefined);
}

export async function canAccess(c: Community, actor: Actor) {
  if (actor.role !== "CANDIDATE") return true;
  if (c.archived) return false;
  if (c.kind === "GENERAL" || c.kind === "INTEREST") return true;
  const p = await prisma.candidateProfile.findUnique({ where: { userId: actor.id } });
  if (!p) return false;
  if (c.kind === "BATCH") return p.batchId === c.refId;
  if (c.kind === "COLLEGE") return p.collegeId === c.refId;
  if (c.kind === "HOUSE") return p.houseId === c.refId;
  if (c.kind === "EVENT") return !!(await prisma.registration.findFirst({ where: { userId: actor.id, activityId: c.refId ?? "", status: "REGISTERED" } }));
  if (c.kind === "TEAM") return !!(await prisma.teamMember.findFirst({ where: { userId: actor.id, teamId: c.refId ?? "" } }));
  return false;
}

export async function accessibleCommunities(actor: Actor) {
  const all = await prisma.community.findMany({ where: { archived: false }, orderBy: [{ kind: "asc" }, { name: "asc" }], include: { _count: { select: { threads: { where: { removedAt: null } } } } } });
  const out = [];
  for (const c of all) if (await canAccess(c, actor)) out.push(c);
  return out;
}

async function guard(actor: Actor, communityId: string) {
  const c = await prisma.community.findUnique({ where: { id: communityId } });
  if (!c || !(await canAccess(c, actor))) throw forbidden("You can't post in this community");
  if (actor.role === "CANDIDATE") {
    const p = await prisma.candidateProfile.findUnique({ where: { userId: actor.id } });
    if (p?.communityRestrictedUntil && p.communityRestrictedUntil > new Date()) throw forbidden("Your community access is temporarily restricted");
    const cfg = await getConfig("community");
    await rateLimit(`post:${actor.id}`, cfg.postsPerMinute, 60);
  }
  return c;
}

async function mentionNotify(text: string, authorId: string, link: string) {
  const handles = [...new Set((text.match(/@([\w.-]{2,30})/g) ?? []).map((m) => m.slice(1).toLowerCase()))].slice(0, 5);
  if (!handles.length) return [];
  const profiles = await prisma.candidateProfile.findMany({ where: { OR: handles.map((h) => ({ displayName: { equals: h, mode: "insensitive" as const } })) }, select: { userId: true } });
  const ids = profiles.map((p) => p.userId).filter((id) => id !== authorId);
  await notify(ids, { kind: "COMMUNITY", title: "You were mentioned in a discussion", link });
  return ids;
}

export async function createThread(actor: Actor, input: { communityId: string; title: string; body: string; kind?: string; pollOptions?: string[] }) {
  const c = await guard(actor, input.communityId);
  const cfg = await getConfig("community");
  const kind = input.kind ?? "DISCUSSION";
  if (kind === "ANNOUNCEMENT" && actor.role === "CANDIDATE") throw forbidden();
  if (kind === "POLL" && (!input.pollOptions || input.pollOptions.filter(Boolean).length < 2)) throw badRequest("Polls need at least two options");
  const t = await prisma.thread.create({
    data: {
      communityId: c.id, authorId: actor.id, kind, title: sanitise(input.title, cfg.blockedWords).slice(0, 140), body: sanitise(input.body, cfg.blockedWords).slice(0, 5000),
      poll: kind === "POLL" ? { options: input.pollOptions!.filter(Boolean).slice(0, 6).map((o) => sanitise(o, cfg.blockedWords)) } : undefined,
    },
  });
  await mentionNotify(input.body, actor.id, `/app/community/thread/${t.id}`);
  if (actor.role === "CANDIDATE") {
    await logEngagement(actor.id, "COMMUNITY", t.id);
    await awardXp({ userId: actor.id, amount: 3, reason: "Started a discussion", sourceType: "COMMUNITY", sourceId: t.id, idempotencyKey: `xp:thread:${t.id}` });
    await evaluateAchievements(actor.id);
  }
  return t;
}

export async function reply(actor: Actor, threadId: string, body: string) {
  const t = await prisma.thread.findUnique({ where: { id: threadId } });
  if (!t || t.removedAt) throw notFound();
  if (t.locked) throw forbidden("This thread is locked");
  await guard(actor, t.communityId);
  const cfg = await getConfig("community");
  const post = await prisma.post.create({ data: { threadId, authorId: actor.id, body: sanitise(body, cfg.blockedWords).slice(0, 3000), mentions: [] } });
  const mentioned = await mentionNotify(body, actor.id, `/app/community/thread/${threadId}`);
  if (t.authorId !== actor.id && !mentioned.includes(t.authorId)) await notify(t.authorId, { kind: "COMMUNITY", title: `New reply on "${t.title}"`, link: `/app/community/thread/${threadId}` });
  if (actor.role === "CANDIDATE") {
    await logEngagement(actor.id, "COMMUNITY", post.id);
    await awardXp({ userId: actor.id, amount: 1, reason: "Replied in community", sourceType: "COMMUNITY", sourceId: post.id, idempotencyKey: `xp:post:${post.id}` });
    await evaluateAchievements(actor.id);
  }
  return post;
}

export async function toggleReaction(actor: Actor, targetType: "THREAD" | "POST", targetId: string, emoji: string) {
  if (!["👍", "🔥", "🎉", "💡", "❤️", "😂"].includes(emoji)) throw badRequest("Unsupported reaction");
  const key = { targetType_targetId_userId_emoji: { targetType, targetId, userId: actor.id, emoji } };
  const ex = await prisma.reaction.findUnique({ where: key });
  if (ex) await prisma.reaction.delete({ where: key });
  else await prisma.reaction.create({ data: { targetType, targetId, userId: actor.id, emoji } });
}

export async function vote(actor: Actor, threadId: string, option: number) {
  const t = await prisma.thread.findUniqueOrThrow({ where: { id: threadId } });
  await guard(actor, t.communityId);
  const opts = (t.poll as { options: string[] } | null)?.options ?? [];
  if (option < 0 || option >= opts.length) throw badRequest("Invalid option");
  await prisma.pollVote.upsert({ where: { threadId_userId: { threadId, userId: actor.id } }, create: { threadId, userId: actor.id, option }, update: { option } });
}

export async function report(actor: Actor, targetType: string, targetId: string, reason: string) {
  if (!reason.trim()) throw badRequest("Tell us what's wrong");
  await rateLimit(`report:${actor.id}`, 10, 3600);
  return prisma.moderationReport.create({ data: { reporterId: actor.id, targetType, targetId, reason: reason.slice(0, 500) } });
}

export async function blockUser(actor: Actor, userId: string, block: boolean) {
  if (userId === actor.id) throw badRequest("You can't block yourself");
  if (block) await prisma.userBlock.upsert({ where: { blockerId_blockedId: { blockerId: actor.id, blockedId: userId } }, create: { blockerId: actor.id, blockedId: userId }, update: {} });
  else await prisma.userBlock.deleteMany({ where: { blockerId: actor.id, blockedId: userId } });
}

export async function moderate(actor: Actor, a: { action: "remove" | "restore" | "lock" | "unlock" | "pin" | "unpin" | "restrict" | "unrestrict" | "dismiss" | "resolve"; targetType?: string; targetId?: string; reportId?: string; days?: number; note?: string }) {
  if (a.reportId) {
    const r = await prisma.moderationReport.findUniqueOrThrow({ where: { id: a.reportId } });
    a.targetType ??= r.targetType; a.targetId ??= r.targetId;
  }
  const now = new Date();
  switch (a.action) {
    case "remove": case "restore":
      if (a.targetType === "THREAD") await prisma.thread.update({ where: { id: a.targetId }, data: { removedAt: a.action === "remove" ? now : null } });
      if (a.targetType === "POST") await prisma.post.update({ where: { id: a.targetId }, data: { removedAt: a.action === "remove" ? now : null } });
      break;
    case "lock": case "unlock": await prisma.thread.update({ where: { id: a.targetId }, data: { locked: a.action === "lock" } }); break;
    case "pin": case "unpin": await prisma.thread.update({ where: { id: a.targetId }, data: { pinned: a.action === "pin" } }); break;
    case "restrict": case "unrestrict": {
      let userId = a.targetId!;
      if (a.targetType === "THREAD") userId = (await prisma.thread.findUniqueOrThrow({ where: { id: a.targetId } })).authorId;
      if (a.targetType === "POST") userId = (await prisma.post.findUniqueOrThrow({ where: { id: a.targetId } })).authorId;
      await prisma.candidateProfile.update({ where: { userId }, data: { communityRestrictedUntil: a.action === "restrict" ? new Date(now.getTime() + (a.days ?? 7) * 86400_000) : null } });
      if (a.action === "restrict") await notify(userId, { kind: "SYSTEM", title: "Your community access is paused", body: `For ${a.days ?? 7} days due to a guideline issue.`, essential: true });
      break;
    }
  }
  if (a.reportId) {
    await prisma.moderationReport.update({ where: { id: a.reportId }, data: { status: a.action === "dismiss" ? "DISMISSED" : "ACTIONED", resolution: a.note ?? a.action, resolvedById: actor.id, resolvedAt: now } });
  }
  await audit(actor.id, `moderation.${a.action}`, a.targetType ?? "Report", a.targetId ?? a.reportId, { note: a.note });
}

/** Find My Squad: ranks candidates who opted in by overlap of interests, games and skills. */
export async function findSquad(userId: string, filters: { skill?: string; game?: string; interest?: string }) {
  const me = await prisma.squadProfile.findUnique({ where: { userId } });
  const blocked = (await prisma.userBlock.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } })).flatMap((b) => [b.blockerId, b.blockedId]);
  const others = await prisma.squadProfile.findMany({
    where: {
      lookingForTeam: true, userId: { notIn: [userId, ...blocked] }, user: { status: "ACTIVE" },
      ...(filters.skill ? { skills: { has: filters.skill } } : {}), ...(filters.game ? { games: { has: filters.game } } : {}), ...(filters.interest ? { interests: { has: filters.interest } } : {}),
    },
    include: { user: { include: { profile: { include: { house: true, track: true } } } } },
    take: 200,
  });
  const overlap = (a: string[] = [], b: string[] = []) => a.filter((x) => b.includes(x)).length;
  return others
    .map((o) => ({
      userId: o.userId, name: o.user.profile?.displayName || o.user.name.split(" ")[0], avatar: o.user.profile?.avatar, house: o.user.profile?.house?.name, houseColor: o.user.profile?.house?.color, track: o.user.profile?.track?.name,
      interests: o.interests, games: o.games, skills: o.skills, availability: o.availability, note: o.note,
      match: me ? overlap(me.interests, o.interests) * 2 + overlap(me.games, o.games) * 2 + overlap(me.skills, o.skills) * 3 + (me.availability && me.availability === o.availability ? 2 : 0) : 0,
    }))
    .sort((a, b) => b.match - a.match)
    .slice(0, 60);
}
