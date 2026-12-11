import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { badRequest } from "@/lib/errors";
import { parseSpreadsheet, suggestMapping } from "@/lib/services/candidates";

export const POST = route(async ({ req, actor }) => {
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) throw badRequest("Choose a file");
  if (file.size > 10 * 1024 * 1024) throw badRequest("Files must be under 10 MB");
  const { headers, rows } = await parseSpreadsheet(Buffer.from(await file.arrayBuffer()), file.name);
  const mapping = suggestMapping(headers);
  const job = await prisma.importJob.create({ data: { fileName: file.name.slice(0, 120), totalRows: rows.length, mapping, report: { raw: rows }, createdById: actor.id } });
  return { jobId: job.id, headers, mapping, totalRows: rows.length, sample: rows.slice(0, 3) };
}, { perm: ["candidates.manage"] });
