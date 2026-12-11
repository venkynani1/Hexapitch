import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { gameLeaderboard } from "@/lib/services/gamification";
import { embedAllowed } from "@/lib/services/games";
import { Card, CardHeader, PageTitle } from "@/components/ui";
import { SingleGame } from "@/components/games/single";
import { HexAvatar } from "@/components/hex";
import { RoomLauncher, ExternalLauncher } from "./launchers";

export default async function GamePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ activity?: string }> }) {
  const actor = await candidatePage();
  const { slug } = await params;
  const { activity } = await searchParams;
  const g = await prisma.game.findUnique({ where: { slug } });
  if (!g || !g.active) notFound();
  const board = await gameLeaderboard(g.id, 10);
  const mine = await prisma.gameResult.aggregate({ where: { gameId: g.id, userId: actor.id }, _max: { score: true }, _count: { _all: true } });
  const multi = g.builtinKey === "trivia" || g.builtinKey === "codebreaker";
  return (
    <div className="space-y-6">
      <PageTitle title={g.name} sub={g.tagline ?? g.category} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {g.integrationMode === "BUILTIN" && !multi && <SingleGame slug={g.slug} kind={g.builtinKey!} activityId={activity} />}
          {g.integrationMode === "BUILTIN" && multi && <RoomLauncher slug={g.slug} activityId={activity} />}
          {g.integrationMode !== "BUILTIN" && <ExternalLauncher slug={g.slug} activityId={activity} mode={g.integrationMode} embed={embedAllowed(g)} allowedOrigin={g.allowedOrigin} />}
          <Card className="p-5"><p className="font-display font-semibold">How to play</p><p className="prose-hv mt-1 text-sm text-muted">{g.instructions ?? g.description}</p></Card>
        </div>
        <Card>
          <CardHeader title="Top players" sub={mine._count._all ? `Your best: ${mine._max.score} (${mine._count._all} plays)` : "Play to get on the board"} />
          <ol className="px-5 pb-5 space-y-2">
            {board.map((r) => (
              <li key={r.userId} className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${r.userId === actor.id ? "bg-brand-500/15" : ""}`}>
                <span className="w-5 text-sm font-bold text-muted">{r.rank}</span><HexAvatar avatar={r.avatar as never} name={r.name} size={28} />
                <span className="flex-1 truncate text-sm">{r.name}</span><span className="tabular-nums text-sm font-semibold">{r.score}</span>
              </li>
            ))}
            {!board.length && <li className="text-sm text-muted">No scores yet.</li>}
          </ol>
        </Card>
      </div>
    </div>
  );
}
