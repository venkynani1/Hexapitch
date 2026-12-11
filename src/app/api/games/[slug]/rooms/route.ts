import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { notFound } from "@/lib/errors";
import { createRoom } from "@/lib/services/games";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route<{ slug: string }>(async ({ req, actor, params }) => {
  await rateLimit(`room:${actor.id}`, 10, 600);
  const { activityId } = await body(req, z.object({ activityId: z.string().optional() }));
  const g = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!g || !g.active) throw notFound();
  const s = await createRoom(g, actor.id, activityId);
  return { code: s.code };
}, { roles: ["CANDIDATE"] });
