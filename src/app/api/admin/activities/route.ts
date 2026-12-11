import { route, body } from "@/lib/api";
import { activityInput, createActivity } from "@/lib/services/activities";

export const POST = route(async ({ req, actor }) => createActivity(await body(req, activityInput), actor), { perm: ["activities.manage"] });
