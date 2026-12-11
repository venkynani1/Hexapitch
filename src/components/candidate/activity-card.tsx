import Link from "next/link";
import type { Activity } from "@prisma/client";
import { CalendarClock, Users, Zap } from "lucide-react";
import { ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { cn, fmtDate } from "@/lib/utils";
import { Badge } from "../ui";

const GRADIENTS: Record<string, string> = {
  Play: "from-brand-600 via-brand-500 to-cyan-500",
  Build: "from-cyan-500 via-sky-600 to-brand-600",
  Learn: "from-emerald-500 via-teal-600 to-cyan-600",
  Voice: "from-amber-500 via-rose-500 to-brand-600",
};

export function ActivityCover({ a, className }: { a: Pick<Activity, "type" | "title" | "coverImage" | "status">; className?: string }) {
  const meta = ACTIVITY_TYPE_META[a.type];
  return (
    <div className={cn("relative overflow-hidden bg-gradient-to-br", GRADIENTS[meta.group], className)}>
      {a.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.coverImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg className="absolute -right-6 -bottom-8 h-40 w-40 opacity-25" viewBox="0 0 100 100" aria-hidden="true">
          <polygon points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5" fill="none" stroke="white" strokeWidth="3" />
          <polygon points="50,20 78,35 78,65 50,80 22,65 22,35" fill="white" opacity=".4" />
        </svg>
      )}
      {a.status === "LIVE" && <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"><span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />Live</span>}
    </div>
  );
}

type A = Activity & { _count?: { registrations: number }; registrations?: { status: string }[] };

export function ActivityCard({ a }: { a: A }) {
  const meta = ACTIVITY_TYPE_META[a.type];
  const mine = a.registrations?.[0];
  return (
    <Link href={`/app/activities/${a.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-brand-500/50 transition-colors">
      <ActivityCover a={a} className="h-28" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>{meta.label}</span>
          {a.participation === "TEAM" && <><span aria-hidden>/</span><span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />Teams</span></>}
        </div>
        <h3 className="font-display font-semibold leading-snug group-hover:text-brand-300">{a.title}</h3>
        {a.summary && <p className="text-sm text-muted line-clamp-2">{a.summary}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-xs">
          {a.startAt && <span className="inline-flex items-center gap-1 text-muted"><CalendarClock className="h-3.5 w-3.5" />{fmtDate(a.startAt)}</span>}
          {(a.participationXp > 0 || a.winnerXp > 0) && <span className="inline-flex items-center gap-1 text-cyan-400"><Zap className="h-3.5 w-3.5" />up to {a.participationXp + a.winnerXp} XP</span>}
          {mine?.status === "REGISTERED" && <Badge tone="green">Registered</Badge>}
          {mine?.status === "WAITLISTED" && <Badge tone="amber">Waitlisted</Badge>}
        </div>
      </div>
    </Link>
  );
}
