import { Target } from "lucide-react";
import { candidatePage } from "@/lib/page-auth";
import { missionsFor } from "@/lib/services/missions";
import { PageTitle, Empty, Card } from "@/components/ui";
import { MissionCard } from "./mission-card";

export const metadata = { title: "Missions" };

export default async function Missions() {
  const actor = await candidatePage();
  const all = await missionsFor(actor.id);
  const drops = all.filter((m) => m.surpriseDrop && (m.live || m.upcoming) && !m.completedAt);
  const active = all.filter((m) => m.live && !m.completedAt && !m.surpriseDrop);
  const upcoming = all.filter((m) => m.upcoming && !m.surpriseDrop);
  const done = all.filter((m) => m.completedAt);
  return (
    <div className="space-y-8">
      <PageTitle title="Missions" sub="Daily puzzles, multi-stage quests and hidden trails. Some missions only appear once you find their clue." />
      {drops.length > 0 && <section><h2 className="font-display text-lg font-semibold mb-3 text-amber-300">⚡ Surprise drops</h2><div className="grid gap-4 md:grid-cols-2">{drops.map((m) => <MissionCard key={m.id} m={m} />)}</div></section>}
      <section>
        <h2 className="font-display text-lg font-semibold mb-3">Active</h2>
        {active.length ? <div className="grid gap-4 md:grid-cols-2">{active.map((m) => <MissionCard key={m.id} m={m} />)}</div> : <Card><Empty icon={<Target className="h-6 w-6" />} title="All caught up" body="New missions drop every week. Keep an eye on your notifications." /></Card>}
      </section>
      {upcoming.length > 0 && <section><h2 className="font-display text-lg font-semibold mb-3">Coming soon</h2><div className="grid gap-4 md:grid-cols-2">{upcoming.map((m) => <MissionCard key={m.id} m={m} />)}</div></section>}
      {done.length > 0 && <section><h2 className="font-display text-lg font-semibold mb-3">Completed</h2><div className="grid gap-4 md:grid-cols-2">{done.map((m) => <MissionCard key={m.id} m={m} />)}</div></section>}
      <p className="text-xs text-muted">Missions are optional. If you can't take part in a drop, nothing is lost — there's always another one.</p>
    </div>
  );
}
