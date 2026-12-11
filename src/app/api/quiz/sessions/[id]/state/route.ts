import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { forbidden } from "@/lib/errors";
import { sessionState } from "@/lib/services/quiz";

export const GET = route<{ id: string }>(async ({ req, actor, params }) => {
  const view = req.nextUrl.searchParams.get("view");
  if (actor.role === "CANDIDATE") {
    const p = await prisma.quizParticipant.findUnique({ where: { sessionId_userId: { sessionId: params.id, userId: actor.id } } });
    if (!p) throw forbidden("Join the quiz first");
    if (p.removed) throw forbidden("The host removed you from this session");
    await prisma.quizParticipant.update({ where: { id: p.id }, data: { lastSeenAt: new Date() } });
    return sessionState(params.id, { userId: actor.id, role: "player" });
  }
  return sessionState(params.id, { userId: actor.id, role: view === "spectator" ? "spectator" : "host" });
});
