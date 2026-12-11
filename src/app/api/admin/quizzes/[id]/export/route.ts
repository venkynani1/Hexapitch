import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route } from "@/lib/api";
import { questionAnalytics } from "@/lib/services/quiz";

export const GET = route<{ id: string }>(async ({ params }) => {
  const quiz = await prisma.quiz.findUniqueOrThrow({ where: { id: params.id } });
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Live results");
  ws.columns = ["Session", "Date", "Nickname", "Name", "Email", "Team", "Score", "Answers"].map((h) => ({ header: h, key: h, width: 18 }));
  const sessions = await prisma.quizSession.findMany({ where: { quizId: params.id }, include: { participants: { include: { user: true, _count: { select: { answers: true } } }, orderBy: { score: "desc" } } } });
  for (const s of sessions) for (const p of s.participants) ws.addRow([s.joinCode, s.createdAt, p.nickname, p.user.name, p.user.email, p.teamName, p.score, p._count.answers]);
  const ws2 = wb.addWorksheet("Self-paced attempts");
  ws2.columns = ["Name", "Email", "Score", "Max", "Completed"].map((h) => ({ header: h, key: h, width: 20 }));
  for (const a of await prisma.quizAttempt.findMany({ where: { quizId: params.id, completedAt: { not: null } }, include: { user: true } })) ws2.addRow([a.user.name, a.user.email, a.score, a.maxScore, a.completedAt]);
  const ws3 = wb.addWorksheet("Question analysis");
  ws3.columns = ["Question", "Type", "Difficulty", "Responses", "Correct %", "Avg response ms"].map((h) => ({ header: h, key: h, width: 22 }));
  for (const q of await questionAnalytics(params.id)) ws3.addRow([q.prompt, q.type, q.difficulty, q.responses, q.correctRate, q.avgMs]);
  [ws, ws2, ws3].forEach((w) => (w.getRow(1).font = { bold: true }));
  return new NextResponse(Buffer.from(await wb.xlsx.writeBuffer()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="${quiz.title.replace(/[^\w ]/g, "")}-results.xlsx"` } });
}, { perm: ["quizzes.manage"] });
