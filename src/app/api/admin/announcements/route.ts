import { route, body } from "@/lib/api";
import { announcementInput, createAnnouncement } from "@/lib/services/announcements";

export const POST = route(async ({ req, actor }) => createAnnouncement(await body(req, announcementInput), actor), { perm: ["communications.send"] });
