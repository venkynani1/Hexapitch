import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { canAccess } from "@/lib/services/community";
import { PageTitle, Card } from "@/components/ui";
import { relTime } from "@/lib/utils";
import { NewThread } from "../new-thread";

export default async function Space({ params }: { params: Promise<{ slug: string }> }) {
  const actor = await candidatePage();
  const c = await prisma.community.findUnique({ where: { slug: (await params).slug } });
  if (!c || !(await canAccess(c, actor))) notFound();
  const blocked = (await prisma.userBlock.findMany({ where: { blockerId: actor.id } })).map((b) => b.blockedId);
  const threads = await prisma.thread.findMany({ where: { communityId: c.id, removedAt: null, authorId: { notIn: blocked } }, orderBy: [{ pinned: "desc" }, { createdAt: "desc" }], take: 50, include: { author: { include: { profile: true } }, _count: { select: { posts: { where: { removedAt: null } } } } } });
  return (
    <div className="space-y-5">
      <Link href="/app/community" className="text-sm text-muted hover:text-fg">Community</Link>
      <PageTitle title={c.name} sub={c.description ?? undefined} />
      <NewThread communityId={c.id} />
      <Card>
        <ul className="divide-y divide-line">
          {threads.map((t) => (
            <li key={t.id}><Link href={`/app/community/thread/${t.id}`} className="block px-5 py-3.5 hover:bg-surface2/50">
              <p className="font-medium">{t.pinned && "📌 "}{t.kind === "POLL" && "📊 "}{t.kind === "RECRUIT" && "🤝 "}{t.title}{t.locked && <span className="text-xs text-muted"> (locked)</span>}</p>
              <p className="text-sm text-muted line-clamp-1">{t.body}</p>
              <p className="text-xs text-muted mt-0.5">{t.author.profile?.displayName ?? t.author.name.split(" ")[0]} · {relTime(t.createdAt)} · {t._count.posts} replies</p>
            </Link></li>
          ))}
          {!threads.length && <li className="px-5 py-8 text-center text-muted text-sm">Be the first to start a conversation here.</li>}
        </ul>
      </Card>
    </div>
  );
}
