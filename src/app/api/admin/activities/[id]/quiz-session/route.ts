import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { badRequest } from "@/lib/errors";
import { assertCanHost } from "@/lib/services/activities";
import { createLiveSession } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  await assertCanHost(params.id, actor);
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: params.id } });
  if (!a.quizId) throw badRequest("Attach a quiz to this activity first");
  const open = await prisma.quizSession.findFirst({ where: { activityId: a.id, status: { not: "ENDED" } } });
  if (open) return open;
  return createLiveSession(a.quizId, actor, a.id);
}, { perm: ["activities.manage", "activities.host"] });
