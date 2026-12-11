import { route, body } from "@/lib/api";
import { announcementInput, resolveRecipients } from "@/lib/services/announcements";

export const POST = route(async ({ req }) => {
  const i = await body(req, announcementInput.pick({ audience: true }));
  return { recipients: (await resolveRecipients(i.audience)).length };
}, { perm: ["communications.send"] });
