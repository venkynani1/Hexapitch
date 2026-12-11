import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { validateRows } from "@/lib/services/candidates";

const schema = z.object({ mapping: z.record(z.string(), z.string()), edits: z.record(z.string(), z.record(z.string(), z.string())).default({}) });

export const POST = route<{ id: string }>(async ({ req, params }) => {
  const { mapping, edits } = await body(req, schema);
  const job = await prisma.importJob.findUniqueOrThrow({ where: { id: params.id } });
  const raw = ((job.report as { raw?: Record<string, string>[] }).raw) ?? [];
  const rows = await validateRows(raw, mapping, Object.fromEntries(Object.entries(edits).map(([k, v]) => [Number(k), v])));
  await prisma.importJob.update({ where: { id: job.id }, data: { mapping } });
  return { rows, summary: { create: rows.filter((r) => r.action === "create").length, update: rows.filter((r) => r.action === "update").length, invalid: rows.filter((r) => r.action === "skip").length } };
}, { perm: ["candidates.manage"] });
