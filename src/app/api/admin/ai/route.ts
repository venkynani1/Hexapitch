import { route, body } from "@/lib/api";
import { aiInput, generate } from "@/lib/services/ai";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route(async ({ req, actor }) => {
  await rateLimit(`ai:${actor.id}`, 20, 600);
  return generate(await body(req, aiInput), actor);
}, { perm: ["ai.use"] });
