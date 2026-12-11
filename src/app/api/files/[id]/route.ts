import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyFileSig } from "@/lib/storage";
import { getActor } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "Please sign in" }, { status: 401 });
  if (!verifyFileSig(id, req.nextUrl.searchParams.get("exp"), req.nextUrl.searchParams.get("sig"))) return NextResponse.json({ error: "Link expired" }, { status: 403 });
  const f = await prisma.storedFile.findUnique({ where: { id } });
  if (!f || !f.data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(f.data), {
    headers: { "content-type": f.mime, "content-disposition": `attachment; filename="${f.name.replace(/"/g, "")}"`, "cache-control": "private, max-age=60", "x-content-type-options": "nosniff" },
  });
}
