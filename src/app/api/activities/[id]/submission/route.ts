import { route, body } from "@/lib/api";
import { submitEntry, submissionInput } from "@/lib/services/learning";
import { prisma } from "@/lib/db";
import { forbidden } from "@/lib/errors";

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const input = await body(req, submissionInput);
  if (input.fileId) {
    const f = await prisma.storedFile.findUnique({ where: { id: input.fileId } });
    if (!f || f.ownerId !== actor.id) throw forbidden("Invalid file");
  }
  return submitEntry(params.id, actor.id, input);
}, { roles: ["CANDIDATE"] });
