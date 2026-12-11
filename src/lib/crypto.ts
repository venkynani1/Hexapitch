import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { env } from "./env";

export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hmac = (secret: string, payload: string) => createHmac("sha256", secret).update(payload).digest("hex");

export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Readable join codes without ambiguous characters. */
export function shortCode(len = 6) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/** Compact signed token (HS256 JWT) — used for game launch tokens. */
export function signJwt(payload: Record<string, unknown>, ttlSeconds: number, secret = env.appSecret) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds })).toString("base64url");
  const sig = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifyJwt<T = Record<string, unknown>>(token: string, secret = env.appSecret): T | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, b, s] = parts;
  const expected = createHmac("sha256", secret).update(`${h}.${b}`).digest("base64url");
  if (!safeEqual(s, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(b, "base64url").toString());
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload as T;
  } catch {
    return null;
  }
}

export function generateTempPassword() {
  const upper = "ABCDEFGHJKMNPQRSTUVWXYZ", lower = "abcdefghjkmnpqrstuvwxyz", digits = "23456789", sym = "@#$%!";
  const pick = (s: string) => s[randomBytes(1)[0] % s.length];
  const chars = [pick(upper), pick(lower), pick(digits), pick(sym)];
  const all = upper + lower + digits;
  for (let i = 0; i < 8; i++) chars.push(pick(all));
  return chars.sort(() => randomBytes(1)[0] - 128).join("");
}
