import { Radio } from "lucide-react";
import { candidatePage } from "@/lib/page-auth";
import { visibleActivities } from "@/lib/services/activities";
import { PageTitle, Card, Empty } from "@/components/ui";
import { ActivityCard } from "@/components/candidate/activity-card";
import { JoinByCode } from "./join";

export const metadata = { title: "Live events" };

export default async function Live() {
  const actor = await candidatePage();
  const acts = await visibleActivities(actor.id);
  const live = acts.filter((a) => a.status === "LIVE");
  const soon = acts.filter((a) => a.startAt && a.startAt > new Date() && a.startAt < new Date(Date.now() + 7 * 86400_000) && ["REGISTRATION_OPEN", "REGISTRATION_CLOSED", "SCHEDULED"].includes(a.status));
  return (
    <div className="space-y-8">
      <PageTitle title="Live events" sub="Happening now and in the next seven days." />
      <Card className="p-5 md:p-6"><JoinByCode /></Card>
      <section>
        <h2 className="font-display text-lg font-semibold mb-3 flex items-center gap-2"><Radio className="h-5 w-5 text-rose-400" />Live now</h2>
        {live.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{live.map((a) => <ActivityCard key={a.id} a={a} />)}</div> : <Card><Empty title="Nothing live right now" body="You'll get a notification the moment an event you registered for goes live." /></Card>}
      </section>
      <section>
        <h2 className="font-display text-lg font-semibold mb-3">This week</h2>
        {soon.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{soon.map((a) => <ActivityCard key={a.id} a={a} />)}</div> : <p className="text-muted text-sm">No events scheduled this week yet.</p>}
      </section>
    </div>
  );
}
