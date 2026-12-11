import { z } from "zod";
import { route, body } from "@/lib/api";
import { removeParticipant } from "@/lib/services/quiz";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { participantId } = await body(req, z.object({ participantId: z.string() }));
  await removeParticipant(params.id, participantId, actor);
  return { ok: true };
}, { perm: ["activities.host", "activities.manage"] });
