import Link from "next/link";
import { Flame, Gamepad2, History, Star } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { visibleActivities } from "@/lib/services/activities";
import { PageTitle, Card, CardHeader, Badge } from "@/components/ui";
import { ActivityCard } from "@/components/candidate/activity-card";
import { cn, relTime } from "@/lib/utils";

export const metadata = { title: "Play Arena" };

const GRAD = ["from-brand-600 to-cyan-500", "from-rose-600 to-brand-600", "from-cyan-600 to-emerald-500", "from-amber-500 to-rose-600", "from-blue-600 to-brand-500", "from-emerald-600 to-cyan-600"];

export default async function Play({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const actor = await candidatePage();
  const { c } = await searchParams;
  const games = await prisma.game.findMany({ where: { active: true }, orderBy: [{ featured: "desc" }, { name: "asc" }] });
  const week = new Date(Date.now() - 7 * 86400_000);
  const trending = await prisma.gameResult.groupBy({ by: ["gameId"], where: { createdAt: { gte: week } }, _count: { _all: true }, orderBy: { _count: { gameId: "desc" } }, take: 3 });
  const recent = await prisma.gameResult.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 20, include: { game: true } });
  const stats = await prisma.gameResult.groupBy({ by: ["gameId"], where: { userId: actor.id }, _count: { _all: true }, _max: { score: true } });
  const tournaments = (await visibleActivities(actor.id)).filter((a) => ["MULTIPLAYER_GAME", "EXTERNAL_GAME", "LIVE_QUIZ"].includes(a.type) && !["COMPLETED", "RESULTS_PUBLISHED"].includes(a.status)).slice(0, 3);
  const categories = [...new Set(games.map((g) => g.category))];
  const list = c ? games.filter((g) => g.category === c) : games;
  const recentGames = [...new Map(recent.map((r) => [r.gameId, r])).values()].slice(0, 4);
  const featured = games.find((g) => g.featured);

  return (
    <div className="space-y-8">
      <PageTitle title="Play Arena" sub="Quick games, squad rooms and tournaments. Each game gives XP for your first three plays a day." />
      {featured && (
        <Link href={`/app/play/${featured.slug}`} className="block relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-cyan-500 p-6 md:p-10 text-white">
          <svg className="absolute right-0 top-0 h-full opacity-20" viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5" fill="none" stroke="white" strokeWidth="2" /></svg>
          <Badge className="bg-white/20 border-white/30 text-white"><Star className="h-3 w-3" />Featured</Badge>
          <p className="mt-3 font-display text-4xl md:text-5xl font-bold">{featured.name}</p>
          <p className="mt-2 max-w-lg text-white/85">{featured.tagline}</p>
          <span className="mt-5 inline-flex rounded-xl bg-white px-5 py-2.5 font-semibold text-brand-700">Play now</span>
        </Link>
      )}
      {tournaments.length > 0 && (
        <section><h2 className="font-display text-lg font-semibold mb-3">Upcoming tournaments</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{tournaments.map((a) => <ActivityCard key={a.id} a={a} />)}</div></section>
      )}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="font-display text-lg font-semibold">Game library</h2>
          <div className="flex gap-2 overflow-x-auto scrollbar-none">
            <Link href="/app/play" className={cn("rounded-full border px-3 py-1 text-sm", !c ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>All</Link>
            {categories.map((cat) => <Link key={cat} href={`/app/play?c=${cat}`} className={cn("rounded-full border px-3 py-1 text-sm whitespace-nowrap", c === cat ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>{cat}</Link>)}
          </div>
        </div>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
          {list.map((g, i) => {
            const st = stats.find((s) => s.gameId === g.id);
            const hot = trending.some((t) => t.gameId === g.id);
            return (
              <Link key={g.id} href={`/app/play/${g.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-surface hover:border-brand-500/50">
                <div className={cn("relative h-24 md:h-32 bg-gradient-to-br grid place-items-center", GRAD[i % GRAD.length])}>
                  <Gamepad2 className="h-10 w-10 text-white/80" />
                  {hot && <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-xs text-white"><Flame className="h-3 w-3" />Trending</span>}
                </div>
                <div className="p-3 md:p-4">
                  <p className="font-display font-semibold group-hover:text-brand-300">{g.name}</p>
                  <p className="text-xs text-muted line-clamp-2 mt-0.5">{g.tagline}</p>
                  <p className="text-xs text-muted mt-2">{g.category} · {g.maxPlayers > 1 ? `${g.minPlayers}–${g.maxPlayers} players` : "Solo"}{st ? ` · best ${st._max.score}` : ""}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <Card><CardHeader title="Recently played" />
          <div className="px-5 pb-5 space-y-2">{recentGames.length ? recentGames.map((r) => <Link key={r.id} href={`/app/play/${r.game.slug}`} className="flex justify-between text-sm hover:text-brand-300"><span className="flex items-center gap-2"><History className="h-4 w-4 text-muted" />{r.game.name}</span><span className="text-muted">{relTime(r.createdAt)}</span></Link>) : <p className="text-sm text-muted">Nothing yet — pick a game above.</p>}</div>
        </Card>
        <Card><CardHeader title="Your stats" />
          <div className="px-5 pb-5 space-y-2 text-sm">{stats.length ? stats.map((s) => { const g = games.find((x) => x.id === s.gameId); return g ? <div key={s.gameId} className="flex justify-between"><span>{g.name}</span><span className="text-muted">{s._count._all} plays · best {s._max.score}</span></div> : null; }) : <p className="text-muted">Play a game to start tracking stats.</p>}</div>
        </Card>
      </div>
    </div>
  );
}
