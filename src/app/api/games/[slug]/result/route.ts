import { z } from "zod";
import { route, body } from "@/lib/api";
import { submitBuiltinPlay } from "@/lib/services/games";

export const POST = route(async ({ req, actor }) => {
  const { token, data } = await body(req, z.object({ token: z.string(), data: z.record(z.string(), z.any()) }));
  return submitBuiltinPlay(token, actor.id, data);
}, { roles: ["CANDIDATE"] });
