import { route } from "@/lib/api";
import { DEFAULT_CONFIG, setConfig, type ConfigKey } from "@/lib/config";
import { badRequest } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route(async ({ req, actor }) => {
  const key = req.nextUrl.searchParams.get("key") as ConfigKey;
  if (!key || !(key in DEFAULT_CONFIG)) throw badRequest("Unknown setting");
  const input = (await req.json()) as Record<string, unknown>;
  let value: unknown = input;
  if (key === "levels") {
    const lv = (input.levels as { name: string; xp: number }[]).filter((l) => l.name).map((l) => ({ name: String(l.name), xp: Number(l.xp) })).sort((a, b) => a.xp - b.xp);
    if (!lv.length || lv[0].xp !== 0) throw badRequest("The first level must start at 0 XP");
    value = lv;
  } else {
    const def = DEFAULT_CONFIG[key] as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, d] of Object.entries(def)) {
      if (!(k in input)) continue;
      const v = input[k];
      if (typeof d === "number") { const n = Number(v); if (!Number.isFinite(n) || n < 0) throw badRequest(`${k} must be a positive number`); out[k] = n; }
      else if (typeof d === "boolean") out[k] = !!v;
      else if (Array.isArray(d)) out[k] = String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      else out[k] = String(v ?? "").slice(0, 5000);
    }
    value = out;
  }
  await setConfig(key, value);
  await audit(actor.id, "settings.update", "PlatformConfig", key);
  return { ok: true };
}, { perm: ["settings.manage"] });
