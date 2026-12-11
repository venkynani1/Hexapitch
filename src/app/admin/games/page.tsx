import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PageTitle, Table, Th, Td, Badge, buttonClass } from "@/components/ui";
import { CrudModal } from "@/components/admin/crud-form";
import { GAME_FIELDS } from "./fields";

export const metadata = { title: "Game Studio" };
const MODE: Record<string, string> = { BUILTIN: "Built-in", EXTERNAL: "Mode 1 · external", EMBED: "Mode 2 · embedded", INTEGRATED: "Mode 3 · integrated" };

export default async function Games() {
  await staffPage("games.manage");
  const games = await prisma.game.findMany({ orderBy: [{ integrationMode: "asc" }, { name: "asc" }], include: { _count: { select: { results: true, activities: true } } } });
  return (
    <div>
      <PageTitle title="Game Studio" sub="Register external games without rebuilding the platform. Built-in games ship with HexaVerse." action={<><Link href="/admin/integrations" className={buttonClass("secondary")}>Game SDK docs</Link><CrudModal label="Register game" title="Register a game" entity="game" fields={GAME_FIELDS} initial={{ integrationMode: "INTEGRATED", minPlayers: 1, maxPlayers: 50, xpPerPlay: 20, coinsPerPlay: 5, dailyRewardCap: 3, higherIsBetter: true, active: true }} /></>} />
      <Table>
        <thead><tr><Th>Game</Th><Th>Integration</Th><Th>Category</Th><Th>Players</Th><Th className="text-right">Results</Th><Th className="text-right">Events</Th><Th>Status</Th></tr></thead>
        <tbody>{games.map((g) => (
          <tr key={g.id}><Td><Link href={`/admin/games/${g.id}`} className="font-medium hover:text-brand-400">{g.name}</Link>{g.featured && <Badge tone="brand" className="ml-2">featured</Badge>}<p className="text-xs text-muted">{g.tagline}</p></Td>
            <Td><Badge tone={g.integrationMode === "INTEGRATED" ? "cyan" : "default"}>{MODE[g.integrationMode]}</Badge></Td><Td>{g.category}</Td><Td>{g.minPlayers}–{g.maxPlayers}</Td>
            <Td className="text-right">{g._count.results}</Td><Td className="text-right">{g._count.activities}</Td><Td>{g.active ? <Badge tone="green">active</Badge> : <Badge>inactive</Badge>}</Td></tr>
        ))}</tbody>
      </Table>
    </div>
  );
}
