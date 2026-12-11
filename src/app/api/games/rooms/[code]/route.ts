import { z } from "zod";
import { route, body } from "@/lib/api";
import { roomAction, roomState } from "@/lib/services/games";

export const GET = route<{ code: string }>(async ({ actor, params }) => roomState(params.code, actor.id), { roles: ["CANDIDATE"] });
export const POST = route<{ code: string }>(async ({ req, actor, params }) => {
  const { action, choice, guess } = await body(req, z.object({ action: z.enum(["join", "start", "answer", "guess", "leave"]), choice: z.number().optional(), guess: z.string().optional() }));
  return roomAction(params.code, actor.id, action, { choice, guess });
}, { roles: ["CANDIDATE"] });
