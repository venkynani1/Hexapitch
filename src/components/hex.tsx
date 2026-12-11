import { cn } from "@/lib/utils";

export type AvatarData = { emoji?: string; color?: string; accessory?: string } | null | undefined;

const PALETTE = ["#7c3aed", "#06b6d4", "#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#9333ea", "#0891b2"];
export const AVATAR_EMOJI = ["🦊", "🐺", "🦉", "🐉", "🦄", "🐯", "🐼", "🦅", "🐙", "🦈", "🤖", "👾", "🧠", "🚀", "⚡", "🔥"];

export function colorFor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Hexagon avatar — the platform's signature shape. */
export function HexAvatar({ avatar, name, size = 40, className }: { avatar?: AvatarData; name: string; size?: number; className?: string }) {
  const bg = avatar?.color ?? colorFor(name);
  const content = avatar?.emoji ?? name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className={cn("hex grid place-items-center shrink-0 text-white font-display font-semibold relative", className)}
      style={{ width: size, height: size * 0.94, background: `linear-gradient(135deg, ${bg}, ${bg}cc)`, fontSize: avatar?.emoji ? size * 0.5 : size * 0.36 }} aria-hidden="true">
      {content}
      {avatar?.accessory && <span className="absolute -top-1 right-0" style={{ fontSize: size * 0.32 }}>{avatar.accessory}</span>}
    </div>
  );
}

/** Level badge with XP progress traced around the hexagon edge. */
export function LevelHex({ level, progress, size = 88, label }: { level: number; progress: number; size?: number; label?: string }) {
  const pts = "50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5";
  const perimeter = 6 * 47;
  const gid = `hvlg-${size}-${level}`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Level ${level}${label ? ` ${label}` : ""}, ${Math.round(progress * 100)}% to next level`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-0">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7c3aed" /><stop offset="1" stopColor="#22d3ee" /></linearGradient>
        </defs>
        <polygon points={pts} fill="rgb(var(--surface2))" stroke="rgb(var(--line))" strokeWidth="5" strokeLinejoin="round" />
        <polygon points={pts} fill="none" stroke={`url(#${gid})`} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round"
          strokeDasharray={perimeter} strokeDashoffset={perimeter * (1 - progress)} style={{ transition: "stroke-dashoffset 1.2s ease" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <div className="font-display font-bold" style={{ fontSize: size * 0.32 }}>{level}</div>
          {label && <div className="text-muted mt-0.5" style={{ fontSize: Math.max(9, size * 0.11) }}>{label}</div>}
        </div>
      </div>
    </div>
  );
}

export function HouseChip({ name, color }: { name?: string | null; color?: string | null }) {
  if (!name) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className="hex h-3 w-3" style={{ background: color ?? "#7c3aed" }} />
      {name}
    </span>
  );
}
