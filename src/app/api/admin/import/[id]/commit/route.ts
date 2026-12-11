import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { validateRows, commitImport } from "@/lib/services/candidates";

export const maxDuration = 300;

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const { mapping, edits, sendInvites } = await body(req, z.object({ mapping: z.record(z.string(), z.string()), edits: z.record(z.string(), z.record(z.string(), z.string())).default({}), sendInvites: z.boolean().default(true) }));
  const job = await prisma.importJob.findUniqueOrThrow({ where: { id: params.id } });
  const raw = ((job.report as { raw?: Record<string, string>[] }).raw) ?? [];
  const rows = await validateRows(raw, mapping, Object.fromEntries(Object.entries(edits).map(([k, v]) => [Number(k), v])));
  return commitImport(job.id, rows, { sendInvites, actorId: actor.id });
}, { perm: ["candidates.manage"] });
