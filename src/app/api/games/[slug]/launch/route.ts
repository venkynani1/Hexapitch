import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { notFound } from "@/lib/errors";
import { issueLaunch } from "@/lib/services/games";

export const POST = route<{ slug: string }>(async ({ req, actor, params }) => {
  const { activityId } = await body(req, z.object({ activityId: z.string().optional() }));
  const g = await prisma.game.findUnique({ where: { slug: params.slug } });
  if (!g) throw notFound();
  return issueLaunch(g, actor.id, activityId);
}, { roles: ["CANDIDATE"] });
