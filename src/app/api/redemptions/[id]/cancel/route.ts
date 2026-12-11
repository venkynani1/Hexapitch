import { route } from "@/lib/api";
import { cancelRedemption } from "@/lib/services/rewards";

export const POST = route<{ id: string }>(async ({ actor, params }) => { await cancelRedemption(params.id, actor.id); return { ok: true }; }, { roles: ["CANDIDATE"] });
