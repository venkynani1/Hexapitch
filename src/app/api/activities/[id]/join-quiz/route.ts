import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { notFound } from "@/lib/errors";
import { joinSession } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  const s = await prisma.quizSession.findFirst({ where: { activityId: params.id, status: { not: "ENDED" } }, orderBy: { createdAt: "desc" } });
  if (!s) throw notFound("The quiz lobby isn't open yet");
  return joinSession(s.joinCode, actor.id);
}, { roles: ["CANDIDATE"] });
