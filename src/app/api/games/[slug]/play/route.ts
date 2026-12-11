import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { notFound } from "@/lib/errors";
import { startBuiltinPlay } from "@/lib/services/games";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route<{ slug: string }>(async ({ req, actor, params }) => {
  await rateLimit(`play:${actor.id}`, 60, 600);
  const { activityId } = await body(req, z.object({ activityId: z.string().optional() }));
  const g = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!g || !g.active) throw notFound();
  return startBuiltinPlay(g, actor.id, activityId);
}, { roles: ["CANDIDATE"] });
