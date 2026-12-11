import Link from "next/link";
import { Hash, Home, GraduationCap, Shield, Sparkles, Users, UserSearch } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { accessibleCommunities } from "@/lib/services/community";
import { getConfig } from "@/lib/config";
import { PageTitle, Card, CardHeader, buttonClass } from "@/components/ui";
import { relTime } from "@/lib/utils";

export const metadata = { title: "Community" };
const ICON: Record<string, typeof Hash> = { GENERAL: Home, BATCH: Users, COLLEGE: GraduationCap, HOUSE: Shield, INTEREST: Sparkles, EVENT: Hash, TEAM: Users };

export default async function Community() {
  const actor = await candidatePage();
  const comms = await accessibleCommunities(actor);
  const recent = await prisma.thread.findMany({ where: { communityId: { in: comms.map((c) => c.id) }, removedAt: null }, orderBy: [{ pinned: "desc" }, { createdAt: "desc" }], take: 10, include: { community: true, author: { include: { profile: true } }, _count: { select: { posts: { where: { removedAt: null } } } } } });
  const cfg = await getConfig("community");
  return (
    <div className="space-y-6">
      <PageTitle title="Community" sub="Meet your future colleagues. Only Segue candidates and the engagement team can see these spaces." action={<Link href="/app/community/squad" className={buttonClass("primary")}><UserSearch className="h-4 w-4" />Find My Squad</Link>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card><CardHeader title="Latest discussions" />
            <ul className="divide-y divide-line">
              {recent.map((t) => (
                <li key={t.id}><Link href={`/app/community/thread/${t.id}`} className="block px-5 py-3.5 hover:bg-surface2/50">
                  <p className="font-medium">{t.pinned && "📌 "}{t.kind === "POLL" && "📊 "}{t.kind === "RECRUIT" && "🤝 "}{t.title}</p>
                  <p className="text-xs text-muted mt-0.5">{t.community.name} · {t.author.profile?.displayName ?? t.author.name.split(" ")[0]} · {relTime(t.createdAt)} · {t._count.posts} replies</p>
                </Link></li>
              ))}
              {!recent.length && <li className="px-5 py-6 text-muted text-sm">No discussions yet — start one in a space.</li>}
            </ul>
          </Card>
        </div>
        <div className="space-y-6">
          <Card><CardHeader title="Your spaces" />
            <ul className="px-3 pb-3">
              {comms.map((c) => { const I = ICON[c.kind] ?? Hash; return (
                <li key={c.id}><Link href={`/app/community/${c.slug}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface2"><I className="h-4 w-4 text-brand-400" /><span className="flex-1 truncate text-sm">{c.name}</span><span className="text-xs text-muted">{c._count.threads}</span></Link></li>
              ); })}
            </ul>
          </Card>
          <Card className="p-5 text-sm"><p className="font-semibold">Community guidelines</p><p className="mt-1 text-muted">{cfg.guidelines}</p></Card>
        </div>
      </div>
    </div>
  );
}
