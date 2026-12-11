import type { Activity, ActivityStaff } from "@prisma/client";

export function toWizardValues(a: Activity & { staff: ActivityStaff[] }, invitedEmails = "") {
  return {
    type: a.type, title: a.title, summary: a.summary ?? "", description: a.description, instructions: a.instructions ?? "", coverImage: a.coverImage ?? "", bannerImage: a.bannerImage ?? "",
    attachments: (a.attachments as unknown[]) ?? [], audience: { batchIds: [], collegeIds: [], trackIds: [], groupIds: [], houseIds: [], ...((a.audience as object) ?? {}) },
    inviteOnly: a.inviteOnly, invitedEmails, participation: a.participation, minTeamSize: a.minTeamSize ?? 2, maxTeamSize: a.maxTeamSize ?? 4, maxParticipants: a.maxParticipants ?? "",
    waitlistEnabled: a.waitlistEnabled, registrationRequired: a.registrationRequired, prerequisiteIds: a.prerequisiteIds, optional: a.optional,
    registrationOpensAt: a.registrationOpensAt?.toISOString() ?? "", registrationDeadline: a.registrationDeadline?.toISOString() ?? "", startAt: a.startAt?.toISOString() ?? "", endAt: a.endAt?.toISOString() ?? "",
    reminderHours: a.reminderHours, recurrence: null, scoringMode: a.scoringMode, participationXp: a.participationXp, winnerXp: a.winnerXp, participationCoins: a.participationCoins, winnerCoins: a.winnerCoins,
    winnersCount: a.winnersCount, achievementId: a.achievementId ?? "", certificateEnabled: a.certificateEnabled, feedbackEnabled: a.feedbackEnabled, quizId: a.quizId ?? "", gameId: a.gameId ?? "",
    rubricId: a.rubricId ?? "", seasonId: a.seasonId ?? "", meetingUrl: a.meetingUrl ?? "", externalUrl: a.externalUrl ?? "",
    hostIds: a.staff.filter((s) => s.role === "HOST").map((s) => s.userId), evaluatorIds: a.staff.filter((s) => s.role === "EVALUATOR").map((s) => s.userId),
  };
}
