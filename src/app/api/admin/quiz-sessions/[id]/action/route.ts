import { z } from "zod";
import { route, body } from "@/lib/api";
import { hostAction } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { action, seconds } = await body(req, z.object({ action: z.enum(["start", "next", "reveal", "leaderboard", "pause", "resume", "end", "extend"]), seconds: z.number().int().min(5).max(120).optional() }));
  return hostAction(params.id, action, actor, { seconds });
}, { perm: ["activities.host", "activities.manage", "quizzes.manage"] });
