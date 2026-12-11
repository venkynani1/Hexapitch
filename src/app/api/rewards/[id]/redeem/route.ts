import { route } from "@/lib/api";
import { redeem } from "@/lib/services/rewards";
import { rateLimit } from "@/lib/rate-limit";

export const POST = route<{ id: string }>(async ({ actor, params }) => {
  await rateLimit(`redeem:${actor.id}`, 10, 60);
  return redeem(params.id, actor.id);
}, { roles: ["CANDIDATE"] });
