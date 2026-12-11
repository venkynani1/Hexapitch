import Link from "next/link";
import { Crown, Medal } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { leaderboard, gameLeaderboard, type Board } from "@/lib/services/gamification";
import { PageTitle, Card, Empty } from "@/components/ui";
import { HexAvatar } from "@/components/hex";
import { cn } from "@/lib/utils";
import { getConfig } from "@/lib/config";

export const metadata = { title: "Leaderboards" };

const TABS: { key: string; label: string }[] = [
  { key: "global", label: "Global" }, { key: "weekly", label: "This week" }, { key: "monthly", label: "This month" }, { key: "season", label: "Season" },
  { key: "house", label: "Houses" }, { key: "college", label: "Colleges" }, { key: "batch", label: "Batches" }, { key: "friends", label: "Teammates" }, { key: "games", label: "Games" },
];

export default async function Leaderboards({ searchParams }: { searchParams: Promise<{ b?: string; g?: string }> }) {
  const actor = await candidatePage();
  const { b = "global", g } = await searchParams;
  const games = await prisma.game.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  const gameId = g ?? games[0]?.id;
  const group = ["house", "college", "batch"].includes(b);
  const rows = b === "games" ? (gameId ? await gameLeaderboard(gameId, 50) : []) : await leaderboard(b as Board, { userId: actor.id, limit: 50 });
  const normalised = b === "house" ? (await getConfig("houses")).normaliseScores : true;
  const me = await prisma.candidateProfile.findUnique({ where: { userId: actor.id } });
  return (
    <div>
      <PageTitle title="Leaderboards" sub="Recreational rankings — just for fun, never used for hiring or onboarding decisions." />
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-2 mb-5">
        {TABS.map((t) => <Link key={t.key} href={`/app/leaderboards?b=${t.key}`} className={cn("rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap", b === t.key ? "border-brand-500 bg-brand-500/15" : "border-line text-muted hover:text-fg")}>{t.label}</Link>)}
      </div>
      {b === "games" && <div className="flex gap-2 overflow-x-auto scrollbar-none pb-3 mb-3">{games.map((x) => <Link key={x.id} href={`/app/leaderboards?b=games&g=${x.id}`} className={cn("rounded-lg px-3 py-1 text-sm whitespace-nowrap", gameId === x.id ? "bg-surface2 text-fg" : "text-muted")}>{x.name}</Link>)}</div>}
      {!me?.showOnLeaderboard && !group && <p className="mb-4 rounded-xl bg-surface2 px-4 py-2 text-sm text-muted">You're hidden from leaderboards. Change this in <Link className="text-brand-400 underline" href="/app/profile">Profile</Link>.</p>}
      <Card className="overflow-hidden">
        {rows.length === 0 ? <Empty title="No rankings yet" body="Take part in something and you'll appear here." /> : group ? (
          <ol className="divide-y divide-line">
            {(rows as { rank: number; id: string; name: string; color?: string; members: number; total: number; average: number; score: number }[]).map((r) => (
              <li key={r.id} className={cn("flex items-center gap-4 px-5 py-4", (r.id === me?.houseId || r.id === me?.collegeId || r.id === me?.batchId) && "bg-brand-500/10")}>
                <span className="w-8 font-display text-xl font-bold">{r.rank === 1 ? <Crown className="h-6 w-6 text-amber-400" /> : r.rank}</span>
                {b === "house" && <span className="hex h-8 w-8 shrink-0" style={{ background: r.color }} />}
                <div className="flex-1 min-w-0"><p className="font-semibold truncate">{r.name}</p><p className="text-xs text-muted">{r.members} members · {r.total.toLocaleString()} XP total</p></div>
                <div className="text-right"><p className="font-display text-xl font-bold tabular-nums">{r.score.toLocaleString()}</p><p className="text-xs text-muted">{normalised ? "avg XP per member" : "total XP"}</p></div>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="divide-y divide-line">
            {(rows as { rank: number; userId: string; name: string; avatar: unknown; house?: string; houseColor?: string; score: number }[]).map((r) => (
              <li key={r.userId} className={cn("flex items-center gap-3 px-4 md:px-5 py-3", r.userId === actor.id && "bg-brand-500/10")}>
                <span className="w-8 text-center font-display font-bold">{r.rank <= 3 ? <Medal className={cn("mx-auto h-5 w-5", r.rank === 1 ? "text-amber-400" : r.rank === 2 ? "text-slate-300" : "text-orange-400")} /> : r.rank}</span>
                <HexAvatar avatar={r.avatar as never} name={r.name} size={34} />
                <div className="flex-1 min-w-0"><p className="font-medium truncate">{r.name}{r.userId === actor.id && <span className="text-muted"> (you)</span>}</p>{r.house && <p className="text-xs flex items-center gap-1.5 text-muted"><span className="hex h-2.5 w-2.5" style={{ background: r.houseColor }} />{r.house}</p>}</div>
                <span className="font-display font-semibold tabular-nums">{r.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      {b === "house" && normalised && <p className="mt-3 text-xs text-muted">House scores are averaged per member so larger houses don't win just by size.</p>}
    </div>
  );
}
