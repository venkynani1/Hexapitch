import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { verifySignedRequest, exchangeLaunchToken } from "@/lib/services/games";

/** Game server exchanges the single-use launch token for a player identity + playerRef. HMAC-signed. */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const game = await verifySignedRequest(req.headers, raw);
    const { launchToken } = JSON.parse(raw || "{}");
    if (!launchToken) throw new AppError(400, "launchToken required");
    return NextResponse.json(await exchangeLaunchToken(game, launchToken));
  } catch (e) {
    const err = e instanceof AppError ? e : new AppError(400, "Bad request");
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
