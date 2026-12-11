import { route } from "@/lib/api";
import { cancelAnnouncement } from "@/lib/services/announcements";

export const POST = route<{ id: string }>(async ({ actor, params }) => { await cancelAnnouncement(params.id, actor); return { ok: true }; }, { perm: ["communications.send"] });
