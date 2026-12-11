import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { exportCandidateData } from "@/lib/services/candidates";
import { audit } from "@/lib/audit";

export const GET = route(async ({ actor }) => {
  const data = await exportCandidateData(actor.id);
  await audit(actor.id, "privacy.export", "User", actor.id, undefined, actor.id);
  return new NextResponse(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="hexaverse-my-data.json"` } });
}, { roles: ["CANDIDATE"] });
