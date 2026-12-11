import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { verifySignedRequest, ingestSdkResult } from "@/lib/services/games";

/** Signed result callback. Idempotent on externalId; replay-protected by nonce + timestamp. */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const game = await verifySignedRequest(req.headers, raw);
    const body = JSON.parse(raw || "{}");
    const items = Array.isArray(body.results) ? body.results : [body];
    if (items.length > 500) throw new AppError(400, "Max 500 results per call");
    const out = [];
    for (const r of items) out.push(await ingestSdkResult(game, r));
    return NextResponse.json({ ok: true, results: out });
  } catch (e) {
    const err = e instanceof AppError ? e : new AppError(400, (e as Error).message || "Bad request");
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
