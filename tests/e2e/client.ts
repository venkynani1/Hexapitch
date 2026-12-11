import { createHmac, randomBytes } from "crypto";

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3100";

/** Minimal cookie-jar HTTP client for end-to-end tests. */
export class Client {
  cookie = "";
  async req<T = unknown>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; data: T; headers: Headers }> {
    const isForm = body instanceof FormData;
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(this.cookie ? { cookie: this.cookie } : {}), ...(body && !isForm ? { "content-type": "application/json" } : {}), ...extra },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get("set-cookie");
    if (set) {
      const m = set.match(/hv_session=([^;]*)/);
      if (m) this.cookie = m[1] ? `hv_session=${m[1]}` : "";
    }
    const ct = res.headers.get("content-type") ?? "";
    const data = (ct.includes("json") ? await res.json() : await res.text()) as T;
    return { status: res.status, data, headers: res.headers };
  }
  get<T = unknown>(p: string) { return this.req<T>("GET", p); }
  post<T = unknown>(p: string, b?: unknown) { return this.req<T>("POST", p, b ?? {}); }
  patch<T = unknown>(p: string, b?: unknown) { return this.req<T>("PATCH", p, b ?? {}); }
  async demo(role: string) { const r = await this.post("/api/auth/demo", { role }); if (r.status !== 200) throw new Error(`demo login failed ${r.status}`); return this; }
  async login(email: string, password: string) { return this.post<{ redirect: string }>("/api/auth/login", { email, password }); }
}

export async function signedSdk(path: string, slug: string, secret: string, body: unknown, opts: { nonce?: string; ts?: number } = {}) {
  const raw = JSON.stringify(body);
  const ts = String(opts.ts ?? Date.now());
  const nonce = opts.nonce ?? randomBytes(10).toString("hex");
  const sig = createHmac("sha256", secret).update(`${ts}.${nonce}.${raw}`).digest("hex");
  const res = await fetch(`${BASE}/api/sdk/v1/${path}`, { method: "POST", headers: { "content-type": "application/json", "x-hexaverse-game": slug, "x-hexaverse-timestamp": ts, "x-hexaverse-nonce": nonce, "x-hexaverse-signature": sig }, body: raw });
  return { status: res.status, data: await res.json(), nonce };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const uid = () => Math.random().toString(36).slice(2, 8);
