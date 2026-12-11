import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { candidateWhere } from "@/lib/candidate-query";
import { audit } from "@/lib/audit";

export const GET = route(async ({ req, actor }) => {
  const f = Object.fromEntries(req.nextUrl.searchParams.entries());
  const rows = await prisma.user.findMany({ where: candidateWhere(f), include: { profile: { include: { batch: true, college: true, track: true, house: true } } }, orderBy: { name: "asc" } });
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Candidates");
  ws.columns = ["Name", "Email", "Candidate ID", "Batch", "College", "Track", "Location", "House", "Onboarding status", "Account", "Confirmed onboarding date", "XP", "HexaCoins", "Last active", "Demo data"].map((h) => ({ header: h, key: h, width: 20 }));
  ws.getRow(1).font = { bold: true };
  for (const u of rows) ws.addRow([u.name, u.email, u.profile?.candidateCode, u.profile?.batch?.name, u.profile?.college?.name, u.profile?.track?.name, u.profile?.location, u.profile?.house?.name, u.profile?.onboardingStatus, u.status, u.profile?.onboardingDateConfirmed ? u.profile.expectedOnboardingDate : null, u.profile?.xp, u.profile?.coins, u.lastActiveAt, u.isDemo ? "yes" : "no"]);
  await audit(actor.id, "candidates.export", "User", null, { count: rows.length });
  return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="candidates.xlsx"` } });
}, { perm: ["candidates.view"] });
