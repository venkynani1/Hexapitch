import { z } from "zod";
import { route, body } from "@/lib/api";
import { saveEvaluation } from "@/lib/services/learning";

export const POST = route<{ submissionId: string }>(async ({ req, actor, params }) => {
  const i = await body(req, z.object({ scores: z.record(z.string(), z.number()), feedback: z.string().max(2000).optional(), submit: z.boolean() }));
  return saveEvaluation(params.submissionId, actor, i);
}, { perm: ["evaluations.score", "evaluations.manage"] });
