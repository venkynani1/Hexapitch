import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodSchema } from "zod";
import type { Role } from "@prisma/client";
import { AppError, forbidden } from "./errors";
import { getActor, type Actor } from "./auth";
import type { Permission } from "./permissions";
import { env } from "./env";

type Ctx<P> = { req: NextRequest; actor: Actor; params: P };
type PublicCtx<P> = { req: NextRequest; actor: Actor | null; params: P };

type Opts = { perm?: Permission[]; roles?: Role[]; allowPasswordReset?: boolean };

function errorResponse(e: unknown) {
  if (e instanceof AppError) return NextResponse.json({ error: e.message, code: e.code, details: e.details }, { status: e.status });
  if (e instanceof ZodError) {
    const msg = e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
    return NextResponse.json({ error: msg, code: "VALIDATION", details: e.issues }, { status: 400 });
  }
  console.error(e);
  return NextResponse.json({ error: "Something went wrong. Please try again.", code: "INTERNAL" }, { status: 500 });
}

/** Rejects cross-site state-changing requests (CSRF defence in addition to SameSite cookies). */
function checkOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (tests, curl) don't send Origin; cookies are SameSite=Lax
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    const o = new URL(origin);
    if (o.host !== host && origin !== env.appUrl) throw forbidden("Cross-site request blocked");
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw forbidden("Cross-site request blocked");
  }
}

type RouteCtx = { params: Promise<Record<string, string>> };

/** Authenticated JSON route with permission/role checks. */
export function route<P = Record<string, string>>(fn: (c: Ctx<P>) => Promise<unknown>, opts: Opts = {}) {
  return async (req: NextRequest, ctx: RouteCtx) => {
    try {
      checkOrigin(req);
      const actor = await getActor();
      if (!actor) throw new AppError(401, "Please sign in", "UNAUTHORIZED");
      if (actor.mustResetPassword && !opts.allowPasswordReset) throw new AppError(403, "Please set a new password first", "PASSWORD_RESET_REQUIRED");
      if (opts.roles && !opts.roles.includes(actor.role)) throw forbidden();
      if (opts.perm && !opts.perm.some((p) => actor.permissions.has(p))) throw forbidden();
      const params = ((await ctx?.params) ?? {}) as P;
      const out = await fn({ req, actor, params });
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Public route (login, activation, webhooks). Actor is resolved if a session exists. */
export function publicRoute<P = Record<string, string>>(fn: (c: PublicCtx<P>) => Promise<unknown>, opts: { skipOrigin?: boolean } = {}) {
  return async (req: NextRequest, ctx: RouteCtx) => {
    try {
      if (!opts.skipOrigin) checkOrigin(req);
      const actor = await getActor().catch(() => null);
      const params = ((await ctx?.params) ?? {}) as P;
      const out = await fn({ req, actor, params });
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export async function body<T>(req: NextRequest, schema: ZodSchema<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    json = {};
  }
  return schema.parse(json);
}

export const clientIp = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
