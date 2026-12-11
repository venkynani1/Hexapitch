import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { assertCanHost } from "@/lib/services/activities";

export const GET = route<{ id: string }>(async ({ actor, params }) => {
  await assertCanHost(params.id, actor);
  const a = await prisma.activity.findUniqueOrThrow({ where: { id: params.id } });
  const regs = await prisma.registration.findMany({ where: { activityId: params.id }, include: { user: { include: { profile: { include: { batch: true, college: true, house: true } } } } }, orderBy: [{ rank: "asc" }, { createdAt: "asc" }] });
  const teams = new Map((await prisma.team.findMany({ where: { activityId: params.id } })).map((t) => [t.id, t.name]));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Participants");
  ws.columns = ["Name", "Email", "Candidate ID", "Batch", "College", "House", "Team", "Status", "Registered", "Attended", "Score", "Rank"].map((h) => ({ header: h, key: h, width: 18 }));
  ws.getRow(1).font = { bold: true };
  for (const r of regs) ws.addRow([r.user.name, r.user.email, r.user.profile?.candidateCode, r.user.profile?.batch?.name, r.user.profile?.college?.name, r.user.profile?.house?.name, r.teamId ? teams.get(r.teamId) : "", r.status, r.createdAt, r.attendedAt, r.score, r.rank]);
  return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${a.title.replace(/[^\w ]/g, "").slice(0, 40)}-participants.xlsx"` } });
}, { perm: ["activities.manage", "activities.host"] });
