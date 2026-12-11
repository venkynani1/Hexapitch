import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { badRequest } from "@/lib/errors";
import { assertCanHost } from "@/lib/services/activities";
import { importManualResults } from "@/lib/services/games";

/** Manual result upload for EXTERNAL (Mode 1) games: rows of email + score. */
export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  await assertCanHost(params.id, actor);
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: params.id } });
  if (!a.gameId) throw badRequest("No game attached");
  const { rows } = await body(req, z.object({ rows: z.array(z.object({ email: z.string(), score: z.number(), teamName: z.string().optional() })).min(1).max(5000) }));
  let session = await prisma.gameSession.findFirst({ where: { activityId: a.id } });
  session ??= await prisma.gameSession.create({ data: { gameId: a.gameId, activityId: a.id, code: `ACT${a.id.slice(-5).toUpperCase()}`, status: "ENDED", hostId: actor.id } });
  return importManualResults(a.gameId, rows, actor, session.id);
}, { perm: ["activities.manage", "activities.host"] });
