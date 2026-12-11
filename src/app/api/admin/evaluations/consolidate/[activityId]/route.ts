import { route } from "@/lib/api";
import { consolidateScores } from "@/lib/services/learning";

export const POST = route<{ activityId: string }>(async ({ actor, params }) => consolidateScores(params.activityId, actor), { perm: ["evaluations.manage"] });
