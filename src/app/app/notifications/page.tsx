import Link from "next/link";
import { Bell, Megaphone, Trophy, Gift, Target, Users, Zap } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { PageTitle, Card, Empty, Badge } from "@/components/ui";
import { relTime, cn } from "@/lib/utils";
import { MarkAll, MarkOnView } from "./mark";

export const metadata = { title: "Notifications" };
const ICONS: Record<string, typeof Bell> = { ANNOUNCEMENT: Megaphone, ACHIEVEMENT: Trophy, REWARD: Gift, MISSION: Target, COMMUNITY: Users, ACTIVITY: Zap };

export default async function Notifications({ searchParams }: { searchParams: Promise<{ announcement?: string; f?: string }> }) {
  const actor = await candidatePage();
  const { announcement, f } = await searchParams;
  const ann = announcement ? await prisma.announcement.findFirst({ where: { id: announcement, receipts: { some: { userId: actor.id } } } }) : null;
  const items = await prisma.notification.findMany({ where: { userId: actor.id, ...(f === "official" ? { essential: true } : {}) }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((i) => !i.readAt).map((i) => i.id);
  return (
    <div className="space-y-5">
      <PageTitle title="Notifications" action={unread.length ? <MarkAll /> : undefined} />
      <div className="flex gap-2">
        <Link href="/app/notifications" className={cn("rounded-full border px-3 py-1 text-sm", !f ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>All</Link>
        <Link href="/app/notifications?f=official" className={cn("rounded-full border px-3 py-1 text-sm", f === "official" ? "border-brand-500 bg-brand-500/15" : "border-line text-muted")}>Official only</Link>
      </div>
      {ann && (
        <Card className={cn("p-5", ann.category === "OFFICIAL" && "border-amber-500/50")}>
          <MarkOnView announcementId={ann.id} />
          <Badge tone={ann.category === "OFFICIAL" ? "amber" : "brand"}>{ann.category === "OFFICIAL" ? "Official onboarding communication" : "Announcement"}</Badge>
          <h2 className="mt-2 font-display text-xl font-bold">{ann.title}</h2>
          <p className="prose-hv mt-2 text-sm">{ann.body}</p>
          <p className="mt-3 text-xs text-muted">{ann.sentAt && relTime(ann.sentAt)}</p>
        </Card>
      )}
      <Card>
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const I = ICONS[n.kind] ?? Bell;
              const inner = (
                <div className={cn("flex gap-3 px-5 py-4", !n.readAt && "bg-brand-500/5")}>
                  <I className={cn("h-5 w-5 mt-0.5 shrink-0", n.essential ? "text-amber-400" : "text-brand-400")} />
                  <div className="min-w-0 flex-1"><p className={cn("text-sm", !n.readAt && "font-semibold")}>{n.title}</p>{n.body && <p className="text-sm text-muted line-clamp-2">{n.body}</p>}<p className="text-xs text-muted mt-1">{relTime(n.createdAt)}</p></div>
                  {!n.readAt && <span className="h-2 w-2 rounded-full bg-cyan-400 mt-2 shrink-0" aria-label="Unread" />}
                </div>
              );
              return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:bg-surface2/50">{inner}</Link> : inner}</li>;
            })}
          </ul>
        ) : <Empty icon={<Bell className="h-6 w-6" />} title="You're all caught up" />}
      </Card>
      {unread.length > 0 && <MarkOnView ids={unread} />}
    </div>
  );
}
