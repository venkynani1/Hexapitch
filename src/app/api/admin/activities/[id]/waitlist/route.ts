import { route } from "@/lib/api";
import { promoteWaitlist } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ params }) => ({ promoted: (await promoteWaitlist(params.id)).length }), { perm: ["activities.manage"] });
