import { prisma } from "./db";
import { getConfig, levelFor } from "./config";

export async function candidateContext(userId: string) {
  const profile = await prisma.candidateProfile.findUniqueOrThrow({
    where: { userId },
    include: { house: true, batch: true, college: true, track: true, user: { select: { name: true, email: true } } },
  });
  const levels = await getConfig("levels");
  const level = levelFor(profile.xp, levels);
  const now = new Date();
  const season = await prisma.season.findFirst({ where: { active: true, startAt: { lte: now }, endAt: { gte: now } } });
  const seasonProgress = season ? await prisma.seasonProgress.findUnique({ where: { seasonId_userId: { seasonId: season.id, userId } } }) : null;
  return { profile, level, levels, season, seasonProgress, name: profile.displayName || profile.user.name.split(" ")[0] };
}

/** Milestones shown in "My Segue Journey" — only confirmed facts, never speculative dates. */
export async function journeyMilestones(userId: string) {
  const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId }, include: { user: true } });
  const activated = await prisma.auditLog.findFirst({ where: { subjectId: userId, action: "account.activate" }, orderBy: { createdAt: "asc" } });
  const firstCommunity = await prisma.post.findFirst({ where: { authorId: userId }, orderBy: { createdAt: "asc" } }) ?? await prisma.thread.findFirst({ where: { authorId: userId }, orderBy: { createdAt: "asc" } });
  const firstActivity = await prisma.registration.findFirst({ where: { userId, attendedAt: { not: null } }, orderBy: { attendedAt: "asc" } });
  const s = p.onboardingStatus;
  const confirmed = ["ONBOARDING_CONFIRMED", "ONBOARDED"].includes(s);
  return [
    { key: "selected", title: "Selected for Segue", done: true, at: p.user.createdAt, note: "You were selected — congratulations!" },
    { key: "welcome", title: "Welcome to Segue", done: !!p.welcomeCompletedAt, at: p.welcomeCompletedAt ?? activated?.createdAt ?? null, note: "Activated your HexaVerse account and met your house." },
    { key: "community", title: "Community participation", done: !!firstCommunity, at: firstCommunity?.createdAt ?? null, note: "Said hello to your future colleagues." },
    { key: "activities", title: "Pre-joining activities", done: !!firstActivity, at: firstActivity?.attendedAt ?? null, note: "Took part in your first HexaVerse activity." },
    { key: "confirmed", title: "Onboarding confirmation", done: confirmed, at: confirmed && p.onboardingDateConfirmed ? p.expectedOnboardingDate : null, note: confirmed ? (p.onboardingDateConfirmed && p.expectedOnboardingDate ? "Your joining date is confirmed by the onboarding team." : "Confirmed by the onboarding team — date to be shared officially.") : "The onboarding team will confirm this officially. Activities here don't change your joining date." },
    { key: "joined", title: "Official joining", done: s === "ONBOARDED", at: null, note: s === "ONBOARDED" ? "Welcome to Hexaware!" : "Day One." },
  ];
}
