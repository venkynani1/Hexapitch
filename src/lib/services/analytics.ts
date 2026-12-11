import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { daysAgo, pct, startOfDayUTC } from "../utils";

export type Filters = { from?: Date; to?: Date; batchId?: string; collegeId?: string; trackId?: string; houseId?: string; location?: string; activityId?: string };

export function candidateWhere(f: Filters): Prisma.UserWhereInput {
  const p: Prisma.CandidateProfileWhereInput = {};
  if (f.batchId) p.batchId = f.batchId;
  if (f.collegeId) p.collegeId = f.collegeId;
  if (f.trackId) p.trackId = f.trackId;
  if (f.houseId) p.houseId = f.houseId;
  if (f.location) p.location = f.location;
  return { role: "CANDIDATE", profile: { is: p } };
}

export async function overview(f: Filters = {}) {
  const cw = candidateWhere(f);
  const from = f.from ?? daysAgo(30);
  const to = f.to ?? new Date();
  const [invited, activated, awaiting, upcoming, live, completed, xpSum, coinsOut, rating, regs, attended, learners, totalCands] = await Promise.all([
    prisma.user.count({ where: cw }),
    prisma.user.count({ where: { ...cw, status: "ACTIVE" } }),
    prisma.user.count({ where: { ...cw, profile: { is: { ...(cw.profile as { is: object }).is, onboardingStatus: { in: ["AWAITING_ONBOARDING", "ONBOARDING_CONFIRMED", "ACCOUNT_ACTIVATED"] } } } } }),
    prisma.activity.count({ where: { isTemplate: false, status: { in: ["SCHEDULED", "REGISTRATION_OPEN", "REGISTRATION_CLOSED"] }, startAt: { gte: new Date() } } }),
    prisma.activity.count({ where: { status: "LIVE" } }),
    prisma.activity.count({ where: { status: { in: ["COMPLETED", "RESULTS_PUBLISHED"] }, endAt: { gte: from, lte: to } } }),
    prisma.xpTransaction.aggregate({ where: { amount: { gt: 0 }, createdAt: { gte: from, lte: to }, user: cw }, _sum: { amount: true } }),
    prisma.coinTransaction.aggregate({ where: { amount: { gt: 0 }, createdAt: { gte: from, lte: to }, user: cw }, _sum: { amount: true } }),
    prisma.feedback.aggregate({ where: { createdAt: { gte: from, lte: to } }, _avg: { rating: true }, _count: { _all: true } }),
    prisma.registration.count({ where: { status: "REGISTERED", createdAt: { gte: from, lte: to }, user: cw } }),
    prisma.registration.count({ where: { status: "REGISTERED", attendedAt: { not: null }, createdAt: { gte: from, lte: to }, user: cw } }),
    prisma.resourceCompletion.groupBy({ by: ["userId"], where: { completedAt: { gte: from, lte: to }, user: cw } }),
    prisma.user.count({ where: { ...cw, status: "ACTIVE" } }),
  ]);
  const activeSince = async (d: Date) => (await prisma.engagementEvent.groupBy({ by: ["userId"], where: { day: { gte: startOfDayUTC(d) }, user: cw } })).length;
  const [dau, wau, mau] = await Promise.all([activeSince(new Date()), activeSince(daysAgo(6)), activeSince(daysAgo(29))]);
  const redeemed = await prisma.redemption.count({ where: { status: { in: ["APPROVED", "FULFILLED"] }, createdAt: { gte: from, lte: to } } });
  return {
    invited, activated, activationRate: pct(activated, invited), awaiting, dau, wau, mau, upcoming, live, completed,
    participationRate: pct(attended, regs), registrations: regs, attended,
    learningParticipation: pct(learners.length, totalCands), learners: learners.length,
    xpAwarded: xpSum._sum.amount ?? 0, coinsAwarded: coinsOut._sum.amount ?? 0, rewardsRedeemed: redeemed,
    feedbackAvg: rating._avg.rating ? Math.round(rating._avg.rating * 10) / 10 : null, feedbackCount: rating._count._all,
  };
}

export async function funnel(f: Filters = {}) {
  const cw = candidateWhere(f);
  const invited = await prisma.user.count({ where: cw });
  const activated = await prisma.user.count({ where: { ...cw, status: "ACTIVE" } });
  const welcomed = await prisma.user.count({ where: { ...cw, profile: { is: { ...(cw.profile as { is: object }).is, welcomeCompletedAt: { not: null } } } } });
  const registered = (await prisma.registration.groupBy({ by: ["userId"], where: { status: "REGISTERED", user: cw } })).length;
  const participated = (await prisma.registration.groupBy({ by: ["userId"], where: { attendedAt: { not: null }, user: cw } })).length;
  const repeat = (await prisma.registration.groupBy({ by: ["userId"], where: { attendedAt: { not: null }, user: cw }, having: { userId: { _count: { gte: 3 } } } })).length;
  return [
    { stage: "Invited", value: invited }, { stage: "Activated", value: activated }, { stage: "Completed welcome", value: welcomed },
    { stage: "Registered for an activity", value: registered }, { stage: "Participated", value: participated }, { stage: "3+ activities", value: repeat },
  ];
}

export async function engagementTrend(f: Filters = {}, days = 30) {
  const cw = candidateWhere(f);
  const since = startOfDayUTC(daysAgo(days - 1));
  const rows = await prisma.engagementEvent.groupBy({ by: ["day", "userId"], where: { day: { gte: since }, user: cw } });
  const regs = await prisma.engagementEvent.groupBy({ by: ["day"], where: { day: { gte: since }, type: { in: ["REGISTER", "ATTEND", "COMPLETE", "GAME", "QUIZ", "LEARN", "COMMUNITY"] }, user: cw }, _count: { _all: true } });
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since.getTime() + i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    out.push({
      date: key.slice(5),
      activeCandidates: rows.filter((r) => r.day.toISOString().slice(0, 10) === key).length,
      actions: regs.find((r) => r.day.toISOString().slice(0, 10) === key)?._count._all ?? 0,
    });
  }
  return out;
}

export async function participationBy(dim: "batch" | "college" | "track" | "house", f: Filters = {}) {
  const field = `${dim}Id` as "batchId" | "collegeId" | "trackId" | "houseId";
  const cw = candidateWhere(f);
  const profiles = await prisma.candidateProfile.findMany({ where: { user: cw }, select: { userId: true, [field]: true, user: { select: { status: true } } } as never });
  const participants = new Set((await prisma.registration.groupBy({ by: ["userId"], where: { attendedAt: { not: null } } })).map((r) => r.userId));
  const refs = dim === "batch" ? await prisma.batch.findMany() : dim === "college" ? await prisma.college.findMany() : dim === "track" ? await prisma.track.findMany() : await prisma.house.findMany();
  const names = new Map(refs.map((r) => [r.id, r.name]));
  const agg = new Map<string, { name: string; candidates: number; activated: number; participants: number }>();
  for (const p of profiles as unknown as { userId: string; user: { status: string } & Record<string, unknown> }[]) {
    const id = ((p as unknown as Record<string, string | null>)[field]) ?? "none";
    const row = agg.get(id) ?? { name: names.get(id) ?? "Unassigned", candidates: 0, activated: 0, participants: 0 };
    row.candidates++;
    if (p.user.status === "ACTIVE") row.activated++;
    if (participants.has(p.userId)) row.participants++;
    agg.set(id, row);
  }
  return [...agg.values()].map((r) => ({ ...r, participationRate: pct(r.participants, r.activated) })).sort((a, b) => b.candidates - a.candidates);
}

export async function activityPopularity(f: Filters = {}, limit = 12) {
  const acts = await prisma.activity.findMany({
    where: { isTemplate: false, status: { notIn: ["DRAFT"] }, ...(f.from ? { startAt: { gte: f.from } } : {}) },
    include: { _count: { select: { registrations: { where: { status: "REGISTERED" } }, feedback: true } }, registrations: { where: { attendedAt: { not: null } }, select: { id: true } }, feedback: { select: { rating: true } } },
    orderBy: { startAt: "desc" }, take: 100,
  });
  return acts.map((a) => ({
    id: a.id, title: a.title, type: a.type, status: a.status, registered: a._count.registrations, attended: a.registrations.length,
    conversion: pct(a.registrations.length, a._count.registrations), rating: a.feedback.length ? Math.round((a.feedback.reduce((x, y) => x + y.rating, 0) / a.feedback.length) * 10) / 10 : null,
  })).sort((a, b) => b.registered - a.registered).slice(0, limit);
}

/** Weekly retention: of candidates first active in week W, % active again in each later week. */
export async function retention(weeks = 6) {
  const since = startOfDayUTC(daysAgo(weeks * 7));
  const events = await prisma.engagementEvent.findMany({ where: { day: { gte: since }, user: { role: "CANDIDATE" } }, select: { userId: true, day: true } });
  const wk = (d: Date) => Math.floor((d.getTime() - since.getTime()) / (7 * 86400_000));
  const first = new Map<string, number>();
  const activeWeeks = new Map<string, Set<number>>();
  for (const e of events) {
    const w = wk(e.day);
    if (!first.has(e.userId) || first.get(e.userId)! > w) first.set(e.userId, w);
    if (!activeWeeks.has(e.userId)) activeWeeks.set(e.userId, new Set());
    activeWeeks.get(e.userId)!.add(w);
  }
  const cohorts = [];
  for (let c = 0; c < weeks; c++) {
    const members = [...first.entries()].filter(([, w]) => w === c).map(([u]) => u);
    const row: { cohort: string; size: number; weeks: (number | null)[] } = { cohort: `Week ${c + 1}`, size: members.length, weeks: [] };
    for (let k = 0; k < weeks - c; k++) row.weeks.push(members.length ? pct(members.filter((u) => activeWeeks.get(u)!.has(c + k)).length, members.length) : null);
    cohorts.push(row);
  }
  return cohorts;
}

export async function learningStats() {
  const resources = await prisma.learningResource.findMany({ where: { published: true }, include: { _count: { select: { completions: true } } } });
  const challenges = await prisma.activity.findMany({ where: { type: { in: ["CODING_CHALLENGE", "HACKATHON", "DESIGNATHON", "INNOVATION_PITCH", "FILE_SUBMISSION", "VIDEO_SUBMISSION"] }, isTemplate: false, status: { not: "DRAFT" } }, include: { _count: { select: { submissions: true, registrations: { where: { status: "REGISTERED" } } } } } });
  return {
    resources: resources.map((r) => ({ title: r.title, completions: r._count.completions })).sort((a, b) => b.completions - a.completions).slice(0, 10),
    challenges: challenges.map((c) => ({ title: c.title, registered: c._count.registrations, submitted: c._count.submissions, completion: pct(c._count.submissions, c._count.registrations) })),
  };
}

export async function emailStats(f: Filters = {}) {
  const from = f.from ?? daysAgo(30);
  const rows = await prisma.emailLog.groupBy({ by: ["status"], where: { createdAt: { gte: from } }, _count: { _all: true } });
  const total = rows.reduce((a, r) => a + r._count._all, 0);
  const receipts = await prisma.announcementReceipt.aggregate({ where: { deliveredAt: { gte: from } }, _count: { _all: true } });
  const read = await prisma.announcementReceipt.count({ where: { deliveredAt: { gte: from }, readAt: { not: null } } });
  return { total, byStatus: Object.fromEntries(rows.map((r) => [r.status, r._count._all])), deliveryRate: pct(rows.filter((r) => r.status === "SENT" || r.status === "OUTBOX").reduce((a, r) => a + r._count._all, 0), total), inAppDelivered: receipts._count._all, inAppReadRate: pct(read, receipts._count._all) };
}

export async function expenditure() {
  const budgets = await prisma.budget.findMany({ include: { expenses: true } });
  const rewardSpend = await prisma.redemption.findMany({ where: { status: { in: ["APPROVED", "FULFILLED"] } }, include: { reward: { select: { unitValue: true, category: true } } } });
  const rewardValue = rewardSpend.reduce((a, r) => a + r.reward.unitValue, 0);
  return {
    budgets: budgets.map((b) => {
      const spent = b.expenses.reduce((a, e) => a + e.amount, 0) + (b.category === "REWARDS" || b.category === "GOODIES" ? rewardValue : 0);
      return { id: b.id, name: b.name, category: b.category, amount: b.amount, spent: Math.round(spent), utilisation: pct(spent, b.amount) };
    }),
    rewardValue: Math.round(rewardValue),
  };
}

export async function candidateTimeline(userId: string) {
  const [audits, events, regs, xp] = await Promise.all([
    prisma.auditLog.findMany({ where: { subjectId: userId }, orderBy: { createdAt: "desc" }, take: 100, include: { actor: { select: { name: true } } } }),
    prisma.engagementEvent.findMany({ where: { userId, type: { not: "ACTIVE" } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.registration.findMany({ where: { userId }, include: { activity: { select: { title: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.xpTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const items = [
    ...audits.map((a) => ({ at: a.createdAt, kind: "admin", text: `${a.action.replace(/[._]/g, " ")}${a.actor ? ` by ${a.actor.name}` : ""}`, meta: a.meta })),
    ...events.map((e) => ({ at: e.createdAt, kind: "engagement", text: e.type.toLowerCase(), meta: null })),
    ...regs.map((r) => ({ at: r.createdAt, kind: "registration", text: `${r.status.toLowerCase()} for ${r.activity.title}${r.attendedAt ? " · attended" : ""}`, meta: null })),
    ...xp.map((x) => ({ at: x.createdAt, kind: "xp", text: `${x.amount > 0 ? "+" : ""}${x.amount} XP — ${x.reason}`, meta: null })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 200);
}
