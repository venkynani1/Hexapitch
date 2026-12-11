import { z } from "zod";
import { route, body } from "@/lib/api";
import { createTeam } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { name } = await body(req, z.object({ name: z.string().trim().min(2).max(40) }));
  return createTeam(params.id, actor.id, name);
}, { roles: ["CANDIDATE"] });
