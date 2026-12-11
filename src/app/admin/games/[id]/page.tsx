import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { env } from "@/lib/env";
import { gameLeaderboard } from "@/lib/services/gamification";
import { PageTitle, Card, CardHeader, Stat, Table, Th, Td, Badge } from "@/components/ui";
import { CrudForm } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { GAME_FIELDS } from "../fields";
import { fmtDate } from "@/lib/utils";
import { SecretReveal } from "./secret";

export default async function GameDetail({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("games.manage");
  const g = await prisma.game.findUnique({ where: { id: (await params).id } });
  if (!g) notFound();
  const [board, recent, plays, players] = await Promise.all([
    gameLeaderboard(g.id, 10),
    prisma.gameResult.findMany({ where: { gameId: g.id }, orderBy: { createdAt: "desc" }, take: 15, include: { user: true } }),
    prisma.gameResult.count({ where: { gameId: g.id } }),
    prisma.gameResult.groupBy({ by: ["userId"], where: { gameId: g.id } }),
  ]);
  const scoring = (g.scoring ?? {}) as { maxScore?: number; higherIsBetter?: boolean };
  const fields = g.integrationMode === "BUILTIN" ? GAME_FIELDS.filter((f) => !["integrationMode", "url", "allowedOrigin"].includes(f.name)) : GAME_FIELDS;
  return (
    <div className="space-y-6">
      <Link href="/admin/games" className="text-sm text-muted">Game Studio</Link>
      <PageTitle title={g.name} sub={`${g.integrationMode.toLowerCase()} · ${g.slug}`} />
      <div className="grid grid-cols-3 gap-3"><Stat label="Plays" value={plays} /><Stat label="Players" value={players.length} /><Stat label="Rewarded plays/day" value={g.dailyRewardCap} /></div>
      {g.integrationMode === "INTEGRATED" && (
        <Card><CardHeader title="Integration credentials" sub="Give these to the game developer. See Integrations → Game SDK for the full contract." />
          <div className="px-5 pb-5 space-y-3 text-sm">
            <div className="grid gap-2 md:grid-cols-2">
              <div><p className="text-muted">Game slug (X-HexaVerse-Game)</p><code className="font-mono">{g.slug}</code></div>
              <div><p className="text-muted">API base</p><code className="font-mono">{env.appUrl}/api/sdk/v1</code></div>
            </div>
            <SecretReveal secret={g.webhookSecret ?? ""} />
            <ActionButton url={`/api/admin/games/${g.id}/rotate-secret`} variant="secondary" size="sm" confirm="Rotate the secret? The game must be updated with the new value immediately." success="Secret rotated">Rotate secret</ActionButton>
          </div>
        </Card>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader title="Settings" /><div className="px-5 pb-5"><CrudForm entity="game" id={g.id} fields={fields} initial={{ ...g, maxScore: scoring.maxScore ?? "", higherIsBetter: scoring.higherIsBetter !== false }} /></div></Card>
        <div className="space-y-6">
          <Card><CardHeader title="Leaderboard" /><ol className="px-5 pb-5 space-y-1 text-sm">{board.map((b) => <li key={b.userId} className="flex justify-between"><span>{b.rank}. {b.name}</span><span className="tabular-nums">{b.score}</span></li>)}{!board.length && <li className="text-muted">No results yet.</li>}</ol></Card>
          <Card><CardHeader title="Recent results" />
            <Table className="border-0 rounded-none"><thead><tr><Th>Player</Th><Th>Score</Th><Th>Source</Th><Th>When</Th></tr></thead><tbody>{recent.map((r) => <tr key={r.id}><Td>{r.user.name}</Td><Td className="tabular-nums">{r.score}</Td><Td><Badge>{r.source.toLowerCase()}</Badge></Td><Td className="text-muted">{fmtDate(r.createdAt)}</Td></tr>)}</tbody></Table>
          </Card>
        </div>
      </div>
    </div>
  );
}
