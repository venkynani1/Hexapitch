import { route } from "@/lib/api";
import { leaveTeam } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ actor, params }) => { await leaveTeam(params.id, actor.id); return { ok: true }; }, { roles: ["CANDIDATE"] });
