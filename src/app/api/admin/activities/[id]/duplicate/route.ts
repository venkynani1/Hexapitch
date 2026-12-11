import { z } from "zod";
import { route, body } from "@/lib/api";
import { duplicateActivity } from "@/lib/services/activities";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { template } = await body(req, z.object({ template: z.boolean().default(false) }));
  return duplicateActivity(params.id, actor, template);
}, { perm: ["activities.manage"] });
