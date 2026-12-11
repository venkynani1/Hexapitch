import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { buildTemplate } from "@/lib/services/candidates";

export const GET = route(async () => new NextResponse(new Uint8Array(await buildTemplate()), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="hexaverse-candidate-template.xlsx"` } }), { perm: ["candidates.manage"] });
