import { route } from "@/lib/api";
import { launchSurpriseDrop } from "@/lib/services/missions";

export const POST = route<{ id: string }>(async ({ actor, params }) => launchSurpriseDrop(params.id, actor), { perm: ["missions.manage"] });
