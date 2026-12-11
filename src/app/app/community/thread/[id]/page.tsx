import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { canAccess } from "@/lib/services/community";
import { Card, Badge } from "@/components/ui";
import { HexAvatar } from "@/components/hex";
import { relTime } from "@/lib/utils";
import { ReplyBox, Reactions, PollBox, ItemMenu } from "./client";

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const actor = await candidatePage();
  const t = await prisma.thread.findUnique({ where: { id: (await params).id }, include: { community: true, author: { include: { profile: true } }, votes: true } });
  if (!t || t.removedAt || !(await canAccess(t.community, actor))) notFound();
  const blocked = (await prisma.userBlock.findMany({ where: { blockerId: actor.id } })).map((b) => b.blockedId);
  const posts = await prisma.post.findMany({ where: { threadId: t.id, removedAt: null, authorId: { notIn: blocked } }, orderBy: { createdAt: "asc" }, include: { author: { include: { profile: true } } } });
  const reactions = await prisma.reaction.findMany({ where: { OR: [{ targetType: "THREAD", targetId: t.id }, { targetType: "POST", targetId: { in: posts.map((p) => p.id) } }] } });
  const rx = (type: string, id: string) => {
    const list = reactions.filter((r) => r.targetType === type && r.targetId === id);
    const counts: Record<string, { n: number; mine: boolean }> = {};
    for (const r of list) { counts[r.emoji] ??= { n: 0, mine: false }; counts[r.emoji].n++; if (r.userId === actor.id) counts[r.emoji].mine = true; }
    return counts;
  };
  const name = (u: { name: string; role: string; profile: { displayName: string | null } | null }) => u.profile?.displayName ?? u.name.split(" ")[0];
  const poll = t.poll as { options: string[] } | null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/app/community/${t.community.slug}`} className="text-sm text-muted hover:text-fg">{t.community.name}</Link>
      <Card className="p-5 md:p-6">
        <div className="flex items-start gap-3">
          <HexAvatar avatar={t.author.profile?.avatar as never} name={name(t.author)} size={40} />
          <div className="min-w-0 flex-1">
            <p className="text-sm"><span className="font-semibold">{name(t.author)}</span>{t.author.role !== "CANDIDATE" && <Badge tone="brand" className="ml-2">Team</Badge>} <span className="text-muted">· {relTime(t.createdAt)}</span></p>
            <h1 className="mt-1 font-display text-2xl font-bold">{t.title}</h1>
          </div>
          {t.authorId !== actor.id && <ItemMenu targetType="THREAD" targetId={t.id} authorId={t.authorId} />}
        </div>
        <p className="prose-hv mt-3 text-[15px]">{t.body}</p>
        {poll && <PollBox threadId={t.id} options={poll.options} counts={poll.options.map((_, i) => t.votes.filter((v) => v.option === i).length)} mine={t.votes.find((v) => v.userId === actor.id)?.option ?? null} />}
        <Reactions targetType="THREAD" targetId={t.id} counts={rx("THREAD", t.id)} />
      </Card>
      <ul className="space-y-3">
        {posts.map((p) => (
          <li key={p.id}><Card className="p-4">
            <div className="flex items-start gap-3">
              <HexAvatar avatar={p.author.profile?.avatar as never} name={name(p.author)} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-sm"><span className="font-semibold">{name(p.author)}</span>{p.author.role !== "CANDIDATE" && <Badge tone="brand" className="ml-2">Team</Badge>} <span className="text-muted">· {relTime(p.createdAt)}</span></p>
                <p className="prose-hv text-[15px] mt-0.5">{p.body}</p>
                <Reactions targetType="POST" targetId={p.id} counts={rx("POST", p.id)} />
              </div>
              {p.authorId !== actor.id && <ItemMenu targetType="POST" targetId={p.id} authorId={p.authorId} />}
            </div>
          </Card></li>
        ))}
      </ul>
      {t.locked ? <p className="text-center text-sm text-muted">This thread is locked.</p> : <ReplyBox threadId={t.id} />}
    </div>
  );
}
