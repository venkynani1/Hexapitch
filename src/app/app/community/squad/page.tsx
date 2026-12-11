import Link from "next/link";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { findSquad } from "@/lib/services/community";
import { PageTitle, Card, Badge, Empty, buttonClass } from "@/components/ui";
import { HexAvatar } from "@/components/hex";

export const metadata = { title: "Find My Squad" };

export default async function Squad({ searchParams }: { searchParams: Promise<{ skill?: string; game?: string; interest?: string }> }) {
  const actor = await candidatePage();
  const f = await searchParams;
  const me = await prisma.squadProfile.findUnique({ where: { userId: actor.id } });
  const people = await findSquad(actor.id, f);
  return (
    <div className="space-y-5">
      <PageTitle title="Find My Squad" sub="Candidates who opted in to teaming up, ranked by shared interests, games and skills." action={<Link href="/app/profile" className={buttonClass("secondary")}>{me ? "Edit my squad profile" : "Create my squad profile"}</Link>} />
      <form className="flex flex-wrap gap-2">
        <input name="skill" defaultValue={f.skill} placeholder="Skill (e.g. Python)" className="h-10 rounded-xl border border-line bg-surface px-3 text-sm" />
        <input name="game" defaultValue={f.game} placeholder="Game" className="h-10 rounded-xl border border-line bg-surface px-3 text-sm" />
        <input name="interest" defaultValue={f.interest} placeholder="Interest" className="h-10 rounded-xl border border-line bg-surface px-3 text-sm" />
        <button className={buttonClass("primary")}>Filter</button>
      </form>
      {people.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <Card key={p.userId} className="p-4">
              <div className="flex items-center gap-3"><HexAvatar avatar={p.avatar as never} name={p.name} size={44} /><div className="min-w-0"><p className="font-semibold truncate">{p.name}</p><p className="text-xs text-muted">{[p.house, p.track].filter(Boolean).join(" · ")}</p></div>{p.match > 0 && <Badge tone="cyan" className="ml-auto">{p.match} match</Badge>}</div>
              <div className="mt-3 flex flex-wrap gap-1">{[...p.skills, ...p.interests, ...p.games].slice(0, 8).map((t) => <Badge key={t}>{t}</Badge>)}</div>
              {p.availability && <p className="mt-2 text-xs text-muted">Available: {p.availability}</p>}
              {p.note && <p className="mt-1 text-sm text-muted">“{p.note}”</p>}
              <p className="mt-3 text-xs text-muted">Create a team on an activity and share your team code with them in the community.</p>
            </Card>
          ))}
        </div>
      ) : <Card><Empty title="No matches yet" body="Try fewer filters, or check back as more candidates opt in." /></Card>}
    </div>
  );
}
