import { route } from "@/lib/api";
import { badRequest } from "@/lib/errors";
import { importQuestions } from "@/lib/services/quiz";
import { audit } from "@/lib/audit";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || !/\.xlsx$/i.test(file.name)) throw badRequest("Upload the .xlsx question template");
  const r = await importQuestions(params.id, Buffer.from(await file.arrayBuffer()));
  await audit(actor.id, "questions.import", "QuestionBank", params.id, { ok: r.filter((x) => x.ok).length, failed: r.filter((x) => !x.ok).length });
  return r;
}, { perm: ["quizzes.manage"] });
