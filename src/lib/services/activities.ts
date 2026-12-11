import { z } from "zod";
import { ActivityType, type Activity, type ActivityStatus, type Prisma } from "@prisma/client";
import { prisma } from "../db";
import { badRequest, conflict, forbidden, notFound } from "../errors";
import { audit } from "../audit";
import { shortCode } from "../crypto";
import type { Actor } from "../auth";
import { logEngagement } from "../engagement";
import { matchesAudience, type Audience } from "./audience";
import { grantRewards, awardAchievement, evaluateAchievements } from "./gamification";
import { notify } from "./notify";

export const ACTIVITY_TYPE_META: Record<ActivityType, { label: string; icon: string; submission?: boolean; group: string }> = {
  LIVE_QUIZ: { label: "Live quiz", icon: "Zap", group: "Play" },
  SELF_PACED_QUIZ: { label: "Self-paced quiz", icon: "ListChecks", group: "Play" },
  MULTIPLAYER_GAME: { label: "Multiplayer game", icon: "Gamepad2", group: "Play" },
  EXTERNAL_GAME: { label: "External game", icon: "ExternalLink", group: "Play" },
  AUCTION: { label: "Auction", icon: "Gavel", group: "Play" },
  TREASURE_HUNT: { label: "Treasure hunt", icon: "Map", group: "Play" },
  ESCAPE_ROOM: { label: "Escape room", icon: "KeyRound", group: "Play" },
  CODING_CHALLENGE: { label: "Coding challenge", icon: "Code2", submission: true, group: "Build" },
  HACKATHON: { label: "Hackathon", icon: "Cpu", submission: true, group: "Build" },
  DESIGNATHON: { label: "Designathon", icon: "PenTool", submission: true, group: "Build" },
  INNOVATION_PITCH: { label: "Innovation pitch", icon: "Lightbulb", submission: true, group: "Build" },
  WEBINAR: { label: "Webinar", icon: "Video", group: "Learn" },
  WORKSHOP: { label: "Workshop", icon: "Wrench", group: "Learn" },
  SURVEY: { label: "Survey", icon: "ClipboardList", group: "Voice" },
  POLL: { label: "Poll", icon: "BarChart3", group: "Voice" },
  TEAM_CHALLENGE: { label: "Team challenge", icon: "Users", group: "Play" },
  FILE_SUBMISSION: { label: "File submission challenge", icon: "Upload", submission: true, group: "Build" },
  VIDEO_SUBMISSION: { label: "Video submission challenge", icon: "Clapperboard", submission: true, group: "Build" },
  CUSTOM: { label: "Custom activity", icon: "Sparkles", group: "Play" },
  LEARNING_RESOURCE: { label: "External learning resource", icon: "BookOpen", group: "Learn" },
};

export const STATUS_FLOW: ActivityStatus[] = ["DRAFT", "SCHEDULED", "REGISTRATION_OPEN", "REGISTRATION_CLOSED", "LIVE", "COMPLETED", "RESULTS_PUBLISHED", "ARCHIVED"];

const ALLOWED: Record<ActivityStatus, ActivityStatus[]> = {
  DRAFT: ["SCHEDULED", "REGISTRATION_OPEN", "LIVE", "ARCHIVED"],
  SCHEDULED: ["DRAFT", "REGISTRATION_OPEN", "LIVE", "ARCHIVED"],
  REGISTRATION_OPEN: ["REGISTRATION_CLOSED", "LIVE", "SCHEDULED", "ARCHIVED"],
  REGISTRATION_CLOSED: ["REGISTRATION_OPEN", "LIVE", "ARCHIVED"],
  LIVE: ["COMPLETED", "REGISTRATION_CLOSED"],
  COMPLETED: ["RESULTS_PUBLISHED", "LIVE", "ARCHIVED"],
  RESULTS_PUBLISHED: ["ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

const dt = z.union([z.string(), z.null()]).optional().transform((v) => (v ? new Date(v) : null));
const int = (d = 0) => z.coerce.number().int().min(0).default(d);

export const activityInput = z.object({
  type: z.nativeEnum(ActivityType),
  title: z.string().trim().min(3).max(120),
  summary: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().min(10).max(10000),
  instructions: z.string().max(10000).optional().nullable(),
  coverImage: z.string().max(500).optional().nullable(),
  bannerImage: z.string().max(500).optional().nullable(),
  participation: z.enum(["INDIVIDUAL", "TEAM"]).default("INDIVIDUAL"),
  minTeamSize: z.coerce.number().int().min(1).max(20).optional().nullable(),
  maxTeamSize: z.coerce.number().int().min(1).max(20).optional().nullable(),
  maxParticipants: z.coerce.number().int().min(1).optional().nullable(),
  waitlistEnabled: z.boolean().default(true),
  registrationRequired: z.boolean().default(true),
  registrationOpensAt: dt,
  registrationDeadline: dt,
  startAt: dt,
  endAt: dt,
  audience: z.object({ batchIds: z.array(z.string()).optional(), collegeIds: z.array(z.string()).optional(), trackIds: z.array(z.string()).optional(), groupIds: z.array(z.string()).optional(), houseIds: z.array(z.string()).optional() }).optional().nullable(),
  inviteOnly: z.boolean().default(false),
  invitedUserIds: z.array(z.string()).optional(),
  prerequisiteIds: z.array(z.string()).default([]),
  optional: z.boolean().default(true),
  scoringMode: z.enum(["AUTO", "MANUAL"]).default("AUTO"),
  participationXp: int(20),
  winnerXp: int(50),
  participationCoins: int(5),
  winnerCoins: int(25),
  winnersCount: z.coerce.number().int().min(0).max(50).default(3),
  achievementId: z.string().optional().nullable(),
  certificateEnabled: z.boolean().default(false),
  feedbackEnabled: z.boolean().default(true),
  attachments: z.array(z.object({ label: z.string(), url: z.string().url() })).optional().nullable(),
  reminderHours: z.array(z.coerce.number().int().min(1).max(168)).default([24, 1]),
  externalUrl: z.string().url().optional().nullable().or(z.literal("")),
  meetingUrl: z.string().url().optional().nullable().or(z.literal("")),
  quizId: z.string().optional().nullable(),
  gameId: z.string().optional().nullable(),
  rubricId: z.string().optional().nullable(),
  seasonId: z.string().optional().nullable(),
  hostIds: z.array(z.string()).default([]),
  evaluatorIds: z.array(z.string()).default([]),
  recurrence: z.object({ every: z.enum(["DAY", "WEEK", "MONTH"]), count: z.coerce.number().int().min(1).max(12) }).optional().nullable(),
  isTemplate: z.boolean().default(false),
  templateName: z.string().optional().nullable(),
});
export type ActivityInput = z.infer<typeof activityInput>;

function validateLogic(i: ActivityInput) {
  if (i.startAt && i.endAt && i.endAt <= i.startAt) throw badRequest("End time must be after start time");
  if (i.registrationDeadline && i.startAt && i.registrationDeadline > i.endAt! && i.endAt) throw badRequest("Registration must close before the activity ends");
  if (i.participation === "TEAM") {
    if (!i.minTeamSize || !i.maxTeamSize) throw badRequest("Team activities need minimum and maximum team sizes");
    if (i.minTeamSize > i.maxTeamSize) throw badRequest("Minimum team size cannot exceed maximum");
  }
  if ((i.type === "LIVE_QUIZ" || i.type === "SELF_PACED_QUIZ") && !i.quizId && !i.isTemplate) throw badRequest("Pick a quiz for quiz activities");
  if ((i.type === "MULTIPLAYER_GAME" || i.type === "EXTERNAL_GAME") && !i.gameId && !i.isTemplate) throw badRequest("Pick a game from the Game Studio");
}

function toData(i: ActivityInput): Prisma.ActivityUncheckedCreateInput {
  const { hostIds: _h, evaluatorIds: _e, invitedUserIds: _iu, ...rest } = i;
  void _h; void _e; void _iu;
  return {
    ...rest,
    externalUrl: rest.externalUrl || null,
    meetingUrl: rest.meetingUrl || null,
    audience: (rest.audience ?? undefined) as Prisma.InputJsonValue | undefined,
    attachments: (rest.attachments ?? undefined) as Prisma.InputJsonValue | undefined,
    recurrence: (rest.recurrence ?? undefined) as Prisma.InputJsonValue | undefined,
  };
}

async function syncStaff(activityId: string, hostIds: string[], evaluatorIds: string[], invited?: string[]) {
  await prisma.activityStaff.deleteMany({ where: { activityId } });
  await prisma.activityStaff.createMany({
    data: [...hostIds.map((userId) => ({ activityId, userId, role: "HOST" })), ...evaluatorIds.map((userId) => ({ activityId, userId, role: "EVALUATOR" }))],
    skipDuplicates: true,
  });
  if (invited) {
    await prisma.activityInvite.deleteMany({ where: { activityId } });
    await prisma.activityInvite.createMany({ data: invited.map((userId) => ({ activityId, userId })), skipDuplicates: true });
  }
}

export async function createActivity(input: ActivityInput, actor: Actor) {
  validateLogic(input);
  const a = await prisma.activity.create({ data: { ...toData(input), createdById: actor.id } });
  await syncStaff(a.id, input.hostIds, input.evaluatorIds, input.invitedUserIds);
  if (input.recurrence && !input.isTemplate && input.startAt) await createRecurrences(a, input);
  await audit(actor.id, "activity.create", "Activity", a.id, { title: a.title, type: a.type });
  return a;
}

async function createRecurrences(parent: Activity, input: ActivityInput) {
  const step = (d: Date | null, n: number) => {
    if (!d) return null;
    const x = new Date(d);
    if (input.recurrence!.every === "DAY") x.setDate(x.getDate() + n);
    if (input.recurrence!.every === "WEEK") x.setDate(x.getDate() + 7 * n);
    if (input.recurrence!.every === "MONTH") x.setMonth(x.getMonth() + n);
    return x;
  };
  for (let n = 1; n < input.recurrence!.count; n++) {
    const child = await prisma.activity.create({
      data: {
        ...toData(input), recurrence: undefined, recurrenceParentId: parent.id, title: `${input.title} #${n + 1}`,
        startAt: step(input.startAt, n), endAt: step(input.endAt, n), registrationOpensAt: step(input.registrationOpensAt, n), registrationDeadline: step(input.registrationDeadline, n),
        createdById: parent.createdById,
      },
    });
    await syncStaff(child.id, input.hostIds, input.evaluatorIds, input.invitedUserIds);
  }
}

export async function updateActivity(id: string, input: ActivityInput, actor: Actor) {
  validateLogic(input);
  const existing = await prisma.activity.findUnique({ where: { id } });
  if (!existing) throw notFound();
  if (existing.status === "RESULTS_PUBLISHED" || existing.status === "ARCHIVED") throw badRequest("Published or archived activities cannot be edited. Duplicate it instead.");
  const a = await prisma.activity.update({ where: { id }, data: toData(input) });
  await syncStaff(id, input.hostIds, input.evaluatorIds, input.invitedUserIds);
  await audit(actor.id, "activity.update", "Activity", id);
  return a;
}

export async function duplicateActivity(id: string, actor: Actor, asTemplate = false) {
  const src = await prisma.activity.findUniqueOrThrow({ where: { id }, include: { staff: true } });
  const { id: _id, createdAt: _c, updatedAt: _u, publishedAt: _p, resultsPublishedAt: _r, status: _s, recurrenceParentId: _rp, isDemo: _d, ...rest } = src;
  void _id; void _c; void _u; void _p; void _r; void _s; void _rp; void _d;
  const { staff, ...data } = rest;
  const copy = await prisma.activity.create({
    data: {
      ...(data as Prisma.ActivityUncheckedCreateInput),
      audience: (data.audience ?? undefined) as Prisma.InputJsonValue | undefined,
      attachments: (data.attachments ?? undefined) as Prisma.InputJsonValue | undefined,
      recurrence: undefined,
      title: asTemplate ? src.title : `${src.title} (copy)`,
      isTemplate: asTemplate, templateName: asTemplate ? src.title : null, status: "DRAFT", createdById: actor.id,
    },
  });
  await prisma.activityStaff.createMany({ data: staff.map((s) => ({ activityId: copy.id, userId: s.userId, role: s.role })) });
  await audit(actor.id, asTemplate ? "activity.save_template" : "activity.duplicate", "Activity", copy.id, { from: id });
  return copy;
}

export async function transitionActivity(id: string, to: ActivityStatus, actor: Actor) {
  const a = await prisma.activity.findUnique({ where: { id } });
  if (!a) throw notFound();
  if (a.isTemplate) throw badRequest("Templates cannot be published. Create an activity from the template.");
  if (!ALLOWED[a.status].includes(to)) throw badRequest(`Cannot move from ${a.status} to ${to}`);
  if (to === "RESULTS_PUBLISHED") return publishResults(id, actor);
  const data: Prisma.ActivityUpdateInput = { status: to };
  if (["SCHEDULED", "REGISTRATION_OPEN", "LIVE"].includes(to) && !a.publishedAt) data.publishedAt = new Date();
  const updated = await prisma.activity.update({ where: { id }, data });
  await audit(actor.id, "activity.status", "Activity", id, { from: a.status, to });
  if (to === "REGISTRATION_OPEN" && !a.publishedAt) await announceNewActivity(updated);
  if (to === "LIVE") {
    const regs = await prisma.registration.findMany({ where: { activityId: id, status: "REGISTERED" }, select: { userId: true } });
    await notify(regs.map((r) => r.userId), { kind: "ACTIVITY", title: `${a.title} is live now!`, link: `/app/activities/${id}` });
  }
  return updated;
}

async function announceNewActivity(a: Activity) {
  const users = await eligibleUserIds(a);
  await notify(users, { kind: "ACTIVITY", title: `New: ${a.title}`, body: a.summary ?? undefined, link: `/app/activities/${a.id}` });
}

export async function eligibleUserIds(a: Activity): Promise<string[]> {
  if (a.inviteOnly) return (await prisma.activityInvite.findMany({ where: { activityId: a.id } })).map((i) => i.userId);
  const users = await prisma.user.findMany({
    where: { role: "CANDIDATE", status: "ACTIVE" },
    select: { id: true, profile: { select: { batchId: true, collegeId: true, trackId: true, houseId: true } }, groupMemberships: { select: { groupId: true } } },
  });
  return users.filter((u) => u.profile && matchesAudience(u.profile, a.audience as Audience, u.groupMemberships.map((g) => g.groupId))).map((u) => u.id);
}

export async function checkEligibility(a: Activity, userId: string): Promise<{ ok: boolean; reason?: string }> {
  if (a.isTemplate || a.status === "DRAFT" || a.status === "ARCHIVED") return { ok: false, reason: "This activity is not available" };
  if (a.inviteOnly) {
    const inv = await prisma.activityInvite.findUnique({ where: { activityId_userId: { activityId: a.id, userId } } });
    if (!inv) return { ok: false, reason: "This activity is invitation-only" };
  } else {
    const p = await prisma.candidateProfile.findUnique({ where: { userId } });
    const groups = await prisma.candidateGroupMember.findMany({ where: { userId } });
    if (!p || !matchesAudience(p, a.audience as Audience, groups.map((g) => g.groupId))) return { ok: false, reason: "This activity is for a different group of candidates" };
  }
  if (a.prerequisiteIds.length) {
    const done = await prisma.registration.count({ where: { userId, activityId: { in: a.prerequisiteIds }, attendedAt: { not: null } } });
    if (done < a.prerequisiteIds.length) return { ok: false, reason: "Complete the prerequisite activities first" };
  }
  return { ok: true };
}

export async function visibleActivities(userId: string, where: Prisma.ActivityWhereInput = {}) {
  const list = await prisma.activity.findMany({
    where: { isTemplate: false, status: { notIn: ["DRAFT", "ARCHIVED"] }, ...where },
    orderBy: [{ startAt: "asc" }],
    include: { _count: { select: { registrations: { where: { status: "REGISTERED" } } } }, registrations: { where: { userId } }, game: { select: { name: true, slug: true } } },
  });
  const p = await prisma.candidateProfile.findUnique({ where: { userId } });
  const groups = (await prisma.candidateGroupMember.findMany({ where: { userId } })).map((g) => g.groupId);
  const invites = new Set((await prisma.activityInvite.findMany({ where: { userId } })).map((i) => i.activityId));
  return list.filter((a) => (a.inviteOnly ? invites.has(a.id) : p && matchesAudience(p, a.audience as Audience, groups)));
}

// ───────────── Registration & teams ─────────────

function registrationOpen(a: Activity) {
  const now = new Date();
  if (!["REGISTRATION_OPEN", "LIVE", "SCHEDULED"].includes(a.status)) return false;
  if (a.status === "SCHEDULED" && a.registrationOpensAt && a.registrationOpensAt > now) return false;
  if (a.status === "SCHEDULED" && !a.registrationOpensAt) return false;
  if (a.registrationDeadline && a.registrationDeadline < now) return false;
  return true;
}

export async function register(activityId: string, userId: string, opts: { teamId?: string } = {}) {
  const a = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!a) throw notFound();
  const elig = await checkEligibility(a, userId);
  if (!elig.ok) throw forbidden(elig.reason);
  if (!registrationOpen(a)) throw badRequest("Registration is not open for this activity");
  const existing = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (existing && existing.status !== "CANCELLED") return existing;
  const reg = await prisma.$transaction(async (tx) => {
    // Lock the activity row so capacity checks are serialised.
    await tx.$queryRaw`SELECT id FROM "Activity" WHERE id = ${activityId} FOR UPDATE`;
    const count = await tx.registration.count({ where: { activityId, status: "REGISTERED" } });
    const full = a.maxParticipants != null && count >= a.maxParticipants;
    if (full && !a.waitlistEnabled) throw conflict("This activity is full");
    const status = full ? "WAITLISTED" : "REGISTERED";
    return existing
      ? tx.registration.update({ where: { id: existing.id }, data: { status, teamId: opts.teamId ?? null, createdAt: new Date() } })
      : tx.registration.create({ data: { activityId, userId, status, teamId: opts.teamId ?? null } });
  });
  await logEngagement(userId, "REGISTER", activityId);
  await notify(userId, {
    kind: "ACTIVITY",
    title: reg.status === "WAITLISTED" ? `You're on the waitlist for ${a.title}` : `You're registered for ${a.title}`,
    link: `/app/activities/${a.id}`,
  });
  return reg;
}

export async function cancelRegistration(activityId: string, userId: string) {
  const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (!reg || reg.status === "CANCELLED") throw notFound("You are not registered");
  if (reg.attendedAt) throw badRequest("You already took part in this activity");
  await prisma.registration.update({ where: { id: reg.id }, data: { status: "CANCELLED" } });
  if (reg.teamId) await prisma.teamMember.deleteMany({ where: { teamId: reg.teamId, userId } });
  if (reg.status === "REGISTERED") await promoteWaitlist(activityId);
}

export async function promoteWaitlist(activityId: string) {
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: activityId } });
  const count = await prisma.registration.count({ where: { activityId, status: "REGISTERED" } });
  const free = a.maxParticipants == null ? Infinity : a.maxParticipants - count;
  if (free <= 0) return [];
  const next = await prisma.registration.findMany({ where: { activityId, status: "WAITLISTED" }, orderBy: { createdAt: "asc" }, take: Number.isFinite(free) ? free : undefined });
  for (const r of next) {
    await prisma.registration.update({ where: { id: r.id }, data: { status: "REGISTERED" } });
    await notify(r.userId, { kind: "ACTIVITY", title: `A spot opened up — you're in for ${a.title}!`, link: `/app/activities/${a.id}` });
  }
  return next.map((n) => n.userId);
}

export async function createTeam(activityId: string, userId: string, name: string) {
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: activityId } });
  if (a.participation !== "TEAM") throw badRequest("This is an individual activity");
  const mine = await prisma.teamMember.findFirst({ where: { userId, team: { activityId } } });
  if (mine) throw conflict("You are already in a team for this activity");
  const reg = await register(activityId, userId);
  const team = await prisma.team.create({ data: { activityId, name: name.trim().slice(0, 40), joinCode: shortCode(6), captainId: userId, members: { create: { userId } } } });
  await prisma.registration.update({ where: { id: reg.id }, data: { teamId: team.id } });
  return team;
}

export async function joinTeam(code: string, userId: string) {
  const team = await prisma.team.findUnique({ where: { joinCode: code.trim().toUpperCase() }, include: { activity: true, _count: { select: { members: true } } } });
  if (!team || !team.activity) throw notFound("No team with that code");
  if (team.activity.maxTeamSize && team._count.members >= team.activity.maxTeamSize) throw conflict("This team is full");
  const mine = await prisma.teamMember.findFirst({ where: { userId, team: { activityId: team.activityId } } });
  if (mine) throw conflict("You are already in a team for this activity");
  const reg = await register(team.activityId!, userId, { teamId: team.id });
  await prisma.teamMember.create({ data: { teamId: team.id, userId } });
  await prisma.registration.update({ where: { id: reg.id }, data: { teamId: team.id } });
  await notify(team.captainId, { kind: "ACTIVITY", title: `A new member joined ${team.name}`, link: `/app/activities/${team.activityId}` });
  return team;
}

export async function leaveTeam(teamId: string, userId: string) {
  const team = await prisma.team.findUniqueOrThrow({ where: { id: teamId }, include: { members: true } });
  await prisma.teamMember.delete({ where: { teamId_userId: { teamId, userId } } });
  await prisma.registration.updateMany({ where: { activityId: team.activityId!, userId }, data: { teamId: null } });
  const left = team.members.filter((m) => m.userId !== userId);
  if (!left.length) await prisma.team.delete({ where: { id: teamId } });
  else if (team.captainId === userId) await prisma.team.update({ where: { id: teamId }, data: { captainId: left[0].userId } });
}

// ───────────── Attendance, scoring, results ─────────────

export async function markAttendance(activityId: string, userIds: string[], attended: boolean, actor: Actor) {
  await prisma.registration.updateMany({ where: { activityId, userId: { in: userIds } }, data: { attendedAt: attended ? new Date() : null } });
  if (attended) for (const u of userIds) await logEngagement(u, "ATTEND", activityId);
  await audit(actor.id, "activity.attendance", "Activity", activityId, { count: userIds.length, attended });
}

/** Records participation for self-serve activities (games, quizzes, submissions, learning). */
export async function recordParticipation(activityId: string, userId: string, score?: number) {
  const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (reg && reg.status === "REGISTERED") {
    await prisma.registration.update({
      where: { id: reg.id },
      data: { attendedAt: reg.attendedAt ?? new Date(), score: score != null ? Math.max(score, reg.score ?? -Infinity) : reg.score },
    });
  } else if (!reg) {
    await prisma.registration.create({ data: { activityId, userId, status: "REGISTERED", attendedAt: new Date(), score: score ?? null } });
  }
  await logEngagement(userId, "COMPLETE", activityId);
}

export async function setScores(activityId: string, scores: { userId: string; score: number }[], actor: Actor) {
  for (const s of scores) {
    await prisma.registration.updateMany({ where: { activityId, userId: s.userId }, data: { score: s.score, attendedAt: new Date() } });
  }
  await audit(actor.id, "activity.scores", "Activity", activityId, { count: scores.length });
}

/** Ranks participants, issues rewards (idempotent), certificates and notifications. */
export async function publishResults(activityId: string, actor: Actor) {
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: activityId } });
  if (a.status !== "COMPLETED") throw badRequest("Complete the activity before publishing results");
  const regs = await prisma.registration.findMany({ where: { activityId, status: "REGISTERED", attendedAt: { not: null } }, include: { user: true } });
  // Team activities rank by team (best/sum of member scores = team score shared by members)
  const ranked = [...regs].sort((x, y) => (y.score ?? -Infinity) - (x.score ?? -Infinity));
  let rank = 0, prev: number | null | undefined = undefined;
  const ranks = new Map<string, number>();
  ranked.forEach((r, i) => {
    if (r.score !== prev) { rank = i + 1; prev = r.score; }
    ranks.set(r.id, r.score == null ? 0 : rank);
  });
  for (const r of regs) {
    const rk = ranks.get(r.id) ?? 0;
    await prisma.registration.update({ where: { id: r.id }, data: { rank: rk || null } });
    const winner = rk > 0 && rk <= a.winnersCount;
    await grantRewards({ userId: r.userId, xp: a.participationXp, coins: a.participationCoins, reason: `Took part in ${a.title}`, sourceType: "ACTIVITY", sourceId: a.id, key: `act:${a.id}:part:${r.userId}`, createdById: actor.id });
    if (winner) {
      await grantRewards({ userId: r.userId, xp: a.winnerXp, coins: a.winnerCoins, reason: `Rank #${rk} in ${a.title}`, sourceType: "ACTIVITY", sourceId: a.id, key: `act:${a.id}:win:${r.userId}`, createdById: actor.id });
      if (a.achievementId) await awardAchievement(r.userId, a.achievementId, a.id, actor.id);
    }
    if (a.certificateEnabled) {
      await prisma.certificate.createMany({
        data: [{ userId: r.userId, activityId: a.id, title: a.title, kind: winner ? "WINNER" : "PARTICIPATION", code: `HXV-${shortCode(8)}` }],
        skipDuplicates: true,
      });
    }
    await notify(r.userId, { kind: "ACTIVITY", title: `Results are out for ${a.title}`, body: winner ? `You finished #${rk}! 🏆` : "Thanks for taking part!", link: `/app/activities/${a.id}` });
    await evaluateAchievements(r.userId);
  }
  const updated = await prisma.activity.update({ where: { id: activityId }, data: { status: "RESULTS_PUBLISHED", resultsPublishedAt: new Date() } });
  await audit(actor.id, "activity.results_published", "Activity", activityId, { participants: regs.length });
  return updated;
}

export async function submitFeedback(activityId: string, userId: string, rating: number, comment?: string) {
  if (rating < 1 || rating > 5) throw badRequest("Rating must be between 1 and 5");
  const reg = await prisma.registration.findUnique({ where: { activityId_userId: { activityId, userId } } });
  if (!reg) throw forbidden("Register for this activity to leave feedback");
  return prisma.feedback.upsert({
    where: { activityId_userId: { activityId, userId } },
    create: { activityId, userId, rating, comment },
    update: { rating, comment },
  });
}

/** Hosts may only act on activities they are assigned to (admins with activities.manage can act on all). */
export async function assertCanHost(activityId: string, actor: Actor) {
  if (actor.permissions.has("activities.manage")) return;
  const s = await prisma.activityStaff.findFirst({ where: { activityId, userId: actor.id, role: "HOST" } });
  if (!s) throw forbidden("You are not a host for this activity");
}

// ───────────── Scheduled automation (cron) ─────────────

export async function runActivityAutomation() {
  const now = new Date();
  const opened = await prisma.activity.findMany({ where: { status: "SCHEDULED", isTemplate: false, registrationOpensAt: { lte: now } } });
  for (const a of opened) {
    await prisma.activity.update({ where: { id: a.id }, data: { status: "REGISTRATION_OPEN" } });
    await announceNewActivity(a);
  }
  const closed = await prisma.activity.updateMany({ where: { status: "REGISTRATION_OPEN", registrationDeadline: { lte: now } }, data: { status: "REGISTRATION_CLOSED" } });
  // Reminders
  const upcoming = await prisma.activity.findMany({ where: { status: { in: ["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "SCHEDULED"] }, startAt: { gt: now, lte: new Date(now.getTime() + 7 * 86400_000) } } });
  let reminders = 0;
  for (const a of upcoming) {
    const hoursLeft = (a.startAt!.getTime() - now.getTime()) / 3600_000;
    for (const h of a.reminderHours) {
      if (hoursLeft > h) continue;
      const regs = await prisma.registration.findMany({ where: { activityId: a.id, status: "REGISTERED", NOT: { remindersSent: { has: h } } } });
      for (const r of regs) {
        await notify(r.userId, { kind: "ACTIVITY", title: `Reminder: ${a.title} starts in ${h >= 24 ? `${Math.round(h / 24)} day(s)` : `${h} hour(s)`}`, link: `/app/activities/${a.id}` });
        await prisma.registration.update({ where: { id: r.id }, data: { remindersSent: { push: h } } });
        reminders++;
      }
    }
  }
  return { opened: opened.length, closed: closed.count, reminders };
}
