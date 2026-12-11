import { route } from "@/lib/api";
import { xlsxResponse } from "@/lib/xlsx";
import { leaderboard } from "@/lib/services/gamification";

export const GET = route(async () => {
  const [g, h, s] = await Promise.all([leaderboard("global", { limit: 1000 }), leaderboard("house"), leaderboard("season", { limit: 1000 })]);
  return xlsxResponse("leaderboards", [
    { name: "Global XP", columns: ["Rank", "Display name", "House", "XP"], rows: (g as { rank: number; name: string; house?: string; score: number }[]).map((r) => [r.rank, r.name, r.house, r.score]) },
    { name: "Houses", columns: ["Rank", "House", "Members", "Total XP", "Average"], rows: (h as { rank: number; name: string; members: number; total: number; average: number }[]).map((r) => [r.rank, r.name, r.members, r.total, r.average]) },
    { name: "Season", columns: ["Rank", "Display name", "House", "Points"], rows: (s as { rank: number; name: string; house?: string; score: number }[]).map((r) => [r.rank, r.name, r.house, r.score]) },
  ]);
}, { perm: ["analytics.view"] });
