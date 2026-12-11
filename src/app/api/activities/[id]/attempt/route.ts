import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { badRequest, forbidden, notFound } from "@/lib/errors";
import { startAttempt } from "@/lib/services/quiz";
import { checkEligibility } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  const a = await prisma.activity.findUnique({ where: { id: params.id } });
  if (!a || !a.quizId) throw notFound();
  const e = await checkEligibility(a, actor.id);
  if (!e.ok) throw forbidden(e.reason);
  if (!["REGISTRATION_OPEN", "LIVE", "REGISTRATION_CLOSED"].includes(a.status)) throw badRequest("This quiz is not open");
  if (a.registrationRequired) {
    const r = await prisma.registration.findUnique({ where: { activityId_userId: { activityId: a.id, userId: actor.id } } });
    if (r?.status !== "REGISTERED") throw forbidden("Register first");
  }
  return startAttempt(a.quizId, actor.id, a.id);
}, { roles: ["CANDIDATE"] });
