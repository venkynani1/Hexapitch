import type { FieldDef } from "@/components/admin/crud-form";

export const GAME_FIELDS: FieldDef[] = [
  { name: "name", label: "Game name", type: "text", required: true },
  { name: "category", label: "Category", type: "text", required: true, placeholder: "Strategy" },
  { name: "integrationMode", label: "Integration mode", type: "select", options: [{ value: "EXTERNAL", label: "Mode 1 — External launch (new tab, manual results)" }, { value: "EMBED", label: "Mode 2 — Embedded (allow-listed iframe)" }, { value: "INTEGRATED", label: "Mode 3 — Fully integrated (SDK, signed webhooks)" }] },
  { name: "url", label: "Game URL", type: "url", required: true, placeholder: "https://" },
  { name: "allowedOrigin", label: "Allowed origin (embed)", type: "url", hint: "Required for embedded games, e.g. https://game.example.com" },
  { name: "tagline", label: "Tagline", type: "text" },
  { name: "description", label: "Description", type: "textarea", required: true },
  { name: "instructions", label: "Instructions for players", type: "textarea" },
  { name: "thumbnail", label: "Thumbnail URL", type: "url" }, { name: "banner", label: "Cover banner URL", type: "url" },
  { name: "minPlayers", label: "Min players", type: "number" }, { name: "maxPlayers", label: "Max players", type: "number" },
  { name: "xpPerPlay", label: "XP per play", type: "number" }, { name: "coinsPerPlay", label: "HexaCoins per play", type: "number" },
  { name: "dailyRewardCap", label: "Rewarded plays per day", type: "number" }, { name: "maxScore", label: "Maximum valid score", type: "number", hint: "Results above this are rejected" },
  { name: "higherIsBetter", label: "Higher score is better", type: "checkbox" }, { name: "featured", label: "Featured in Play Arena", type: "checkbox" }, { name: "active", label: "Active", type: "checkbox" },
];
