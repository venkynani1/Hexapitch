import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { reportWorkbook } from "@/lib/services/candidates";

export const GET = route<{ id: string }>(async ({ params }) => new NextResponse(new Uint8Array(await reportWorkbook(params.id)), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="import-report.xlsx"` } }), { perm: ["candidates.manage"] });
