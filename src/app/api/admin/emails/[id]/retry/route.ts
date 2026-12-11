import { route } from "@/lib/api";
import { retryEmail } from "@/lib/email";
import { audit } from "@/lib/audit";

export const POST = route<{ id: string }>(async ({ actor, params }) => { await retryEmail(params.id); await audit(actor.id, "email.retry", "EmailLog", params.id); return { ok: true }; }, { perm: ["communications.send"] });
