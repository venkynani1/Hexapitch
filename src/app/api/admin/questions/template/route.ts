import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { questionTemplate } from "@/lib/services/quiz";

export const GET = route(async () => new NextResponse(new Uint8Array(await questionTemplate()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="hexaverse-question-template.xlsx"` } }), { perm: ["quizzes.manage"] });
