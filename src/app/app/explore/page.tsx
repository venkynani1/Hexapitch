import { candidatePage } from "@/lib/page-auth";
import { visibleActivities, ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { PageTitle, Empty } from "@/components/ui";
import { ActivityCard } from "@/components/candidate/activity-card";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Compass } from "lucide-react";

export const metadata = { title: "Explore" };

const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "open", label: "Open for registration" },
  { key: "mine", label: "Registered" },
  { key: "Play", label: "Play" },
  { key: "Build", label: "Build" },
  { key: "Learn", label: "Learn" },
  { key: "past", label: "Past" },
];

export default async function Explore({ searchParams }: { searchParams: Promise<{ f?: string; q?: string }> }) {
  const actor = await candidatePage();
  const { f = "all", q = "" } = await searchParams;
  let list = await visibleActivities(actor.id);
  const now = new Date();
  const past = (a: (typeof list)[number]) => ["COMPLETED", "RESULTS_PUBLISHED"].includes(a.status);
  if (f === "open") list = list.filter((a) => a.status === "REGISTRATION_OPEN" || a.status === "LIVE");
  else if (f === "mine") list = list.filter((a) => a.registrations[0] && a.registrations[0].status !== "CANCELLED");
  else if (f === "past") list = list.filter(past);
  else if (["Play", "Build", "Learn"].includes(f)) list = list.filter((a) => ACTIVITY_TYPE_META[a.type].group === f && !past(a));
  else list = list.filter((a) => !past(a));
  if (q) list = list.filter((a) => `${a.title} ${a.summary ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  list.sort((a, b) => (a.status === "LIVE" ? -1 : b.status === "LIVE" ? 1 : (a.startAt?.getTime() ?? now.getTime()) - (b.startAt?.getTime() ?? now.getTime())));
  if (f === "past") list.reverse();

  return (
    <div>
      <PageTitle title="Explore" sub="Every activity open to you — all optional, all worth XP." />
      <form className="mb-4"><input name="q" defaultValue={q} placeholder="Search activities" className="w-full md:w-80 h-10 rounded-xl border border-line bg-surface px-3 text-sm" /><input type="hidden" name="f" value={f} /></form>
      <div className="flex gap-2 overflow-x-auto scrollbar-none pb-2 mb-4">
        {FILTERS.map((x) => (
          <Link key={x.key} href={`/app/explore?f=${x.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={cn("rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap", f === x.key ? "border-brand-500 bg-brand-500/15 text-fg" : "border-line text-muted hover:text-fg")}>{x.label}</Link>
        ))}
      </div>
      {list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((a) => <ActivityCard key={a.id} a={a} />)}</div>
      ) : <Empty icon={<Compass className="h-6 w-6" />} title="Nothing here yet" body="Try another filter — new activities are added every week." />}
    </div>
  );
}
