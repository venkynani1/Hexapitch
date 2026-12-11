import { route } from "@/lib/api";
import { register, cancelRegistration } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ actor, params }) => register(params.id, actor.id), { roles: ["CANDIDATE"] });
export const DELETE = route<{ id: string }>(async ({ actor, params }) => { await cancelRegistration(params.id, actor.id); return { ok: true }; }, { roles: ["CANDIDATE"] });
