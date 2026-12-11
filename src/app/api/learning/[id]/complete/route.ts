import { route } from "@/lib/api";
import { completeResource } from "@/lib/services/learning";

export const POST = route<{ id: string }>(async ({ actor, params }) => completeResource(params.id, actor.id), { roles: ["CANDIDATE"] });
