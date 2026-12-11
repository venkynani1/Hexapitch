import Link from "next/link";
import { redirect } from "next/navigation";
import { Coins, Flame, Gamepad2, Megaphone, Radio, Sparkles, Target, Trophy } from "lucide-react";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { candidateContext, journeyMilestones } from "@/lib/candidate";
import { visibleActivities } from "@/lib/services/activities";
import { missionsFor } from "@/lib/services/missions";
import { Badge, Card, CardHeader, Empty, Progress, buttonClass } from "@/components/ui";
import { HexAvatar, HouseChip, LevelHex } from "@/components/hex";
import { ActivityCard } from "@/components/candidate/activity-card";
import { JourneyPath } from "@/components/candidate/journey";
import { RefreshOnFocus } from "@/components/client";
import { fmtDate, relTime } from "@/lib/utils";

export const metadata = { title: "Home" };

const greeting = () => {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default async function Dashboard() {
  const actor = await candidatePage();
  const ctx = await candidateContext(actor.id);
  if (!ctx.profile.welcomeCompletedAt) redirect("/app/welcome");
  const { profile, level, season, seasonProgress } = ctx;

  const [acts, missions, achievements, notes, games, milestones] = await Promise.all([
    visibleActivities(actor.id),
    missionsFor(actor.id),
    prisma.candidateAchievement.findMany({ where: { userId: actor.id }, include: { achievement: true }, orderBy: { awardedAt: "desc" }, take: 4 }),
    prisma.notification.findMany({ where: { userId: actor.id, kind: "ANNOUNCEMENT" }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.game.findMany({ where: { active: true }, orderBy: [{ featured: "desc" }, { name: "asc" }], take: 4 }),
    journeyMilestones(actor.id),
  ]);
  const live = acts.filter((a) => a.status === "LIVE");
  const mine = acts.filter((a) => a.registrations[0]?.status === "REGISTERED" && a.startAt && a.startAt > new Date()).slice(0, 6);
  const recommended = acts.filter((a) => !a.registrations[0] && ["REGISTRATION_OPEN", "LIVE"].includes(a.status)).slice(0, 3);
  const liveMissions = missions.filter((m) => m.live && !m.completedAt).slice(0, 4);
  const tiers = (season?.tiers as { tier: number; points: number; reward: string }[] | undefined) ?? [];
  const nextTier = tiers.find((t) => (seasonProgress?.points ?? 0) < t.points);
  const prevPts = tiers.filter((t) => (seasonProgress?.points ?? 0) >= t.points).at(-1)?.points ?? 0;

  // Calendar: next 14 days of registered activities
  const cal = acts.filter((a) => a.registrations[0]?.status === "REGISTERED" && a.startAt && a.startAt > new Date() && a.startAt < new Date(Date.now() + 14 * 86400_000));

  return (
    <div className="space-y-6">
      <RefreshOnFocus />
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-navy-800 via-[#1b1450] to-navy-900 p-5 md:p-7 text-white">
        <svg className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 opacity-20" viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 93,26.5 93,73.5 50,97 7,73.5 7,26.5" fill="none" stroke="#22d3ee" strokeWidth="1.2" /><polygon points="50,15 82,32 82,68 50,85 18,68 18,32" fill="none" stroke="#a78bfa" strokeWidth="1" /></svg>
        <div className="relative flex flex-col md:flex-row md:items-center gap-5">
          <div className="flex items-center gap-4">
            <HexAvatar avatar={profile.avatar as never} name={ctx.name} size={64} />
            <div>
              <p className="text-white/70 text-sm">{greeting()},</p>
              <h1 className="text-2xl md:text-3xl font-bold">{ctx.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-white/80">
                <HouseChip name={profile.house ? `House ${profile.house.name}` : null} color={profile.house?.color} />
                {profile.streakDays > 1 && <span className="inline-flex items-center gap-1"><Flame className="h-4 w-4 text-amber-400" />{profile.streakDays}-day streak</span>}
              </div>
            </div>
          </div>
          <div className="md:ml-auto flex items-center gap-5">
            <LevelHex level={level.index} progress={level.progress} label={level.name} size={92} />
            <div className="space-y-2 min-w-[150px]">
              <div>
                <p className="text-xs text-white/60">Experience</p>
                <p className="font-display text-xl font-semibold tabular-nums">{profile.xp.toLocaleString()} XP</p>
                <p className="text-xs text-white/60">{level.next ? `${(level.next.xp - profile.xp).toLocaleString()} XP to ${level.next.name}` : "Max level reached"}</p>
              </div>
              <Link href="/app/rewards" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-sm hover:bg-white/15"><Coins className="h-4 w-4 text-amber-300" /><span className="tabular-nums font-semibold">{profile.coins}</span> HexaCoins</Link>
            </div>
          </div>
        </div>
      </section>

      {live.length > 0 && (
        <section aria-label="Live now" className="space-y-2">
          {live.map((a) => (
            <Link key={a.id} href={`/app/activities/${a.id}`} className="flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 hover:bg-rose-500/15">
              <Radio className="h-5 w-5 text-rose-400 animate-pulse shrink-0" />
              <div className="min-w-0"><p className="font-semibold truncate">{a.title}</p><p className="text-sm text-muted">Live now — jump in</p></div>
              <span className={buttonClass("danger", "sm") + " ml-auto"}>Join</span>
            </Link>
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader title="Your upcoming events" action={<Link href="/app/explore" className="text-sm text-brand-400 hover:underline">Explore all</Link>} />
            <div className="px-5 pb-5">
              {mine.length ? (
                <ul className="divide-y divide-line">
                  {mine.map((a) => (
                    <li key={a.id}><Link href={`/app/activities/${a.id}`} className="flex items-center gap-3 py-3 hover:text-brand-300">
                      <div className="hex grid h-11 w-11 shrink-0 place-items-center bg-surface2 text-center leading-none"><div><div className="text-[10px] text-muted">{a.startAt!.toLocaleString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })}</div><div className="font-display font-bold">{a.startAt!.toLocaleString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" })}</div></div></div>
                      <div className="min-w-0"><p className="font-medium truncate">{a.title}</p><p className="text-xs text-muted">{fmtDate(a.startAt)} · {relTime(a.startAt!)}</p></div>
                    </Link></li>
                  ))}
                </ul>
              ) : <Empty title="Nothing on your calendar yet" body="Register for an event and it shows up here with reminders." action={<Link href="/app/explore" className={buttonClass("primary", "sm")}>Find something to join</Link>} />}
            </div>
          </Card>

          {recommended.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-semibold mb-3">Recommended for you</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{recommended.map((a) => <ActivityCard key={a.id} a={a} />)}</div>
            </section>
          )}

          <Card>
            <CardHeader title="Missions this week" action={<Link href="/app/missions" className="text-sm text-brand-400 hover:underline">All missions</Link>} />
            <div className="px-5 pb-5 grid gap-3 sm:grid-cols-2">
              {liveMissions.length ? liveMissions.map((m) => (
                <Link key={m.id} href="/app/missions" className="rounded-xl border border-line p-3 hover:border-brand-500/50">
                  <div className="flex items-center gap-2"><Target className="h-4 w-4 text-cyan-400" /><p className="font-medium text-sm truncate">{m.title}</p></div>
                  <Progress className="mt-2.5 h-1.5" value={m.stageIndex / m.stages.length} />
                  <p className="mt-1.5 text-xs text-muted">{m.stageIndex}/{m.stages.length} stages · +{m.xpReward} XP</p>
                </Link>
              )) : <p className="text-sm text-muted">You've cleared every live mission. New ones drop soon.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Quick play" action={<Link href="/app/play" className="text-sm text-brand-400 hover:underline">Play Arena</Link>} />
            <div className="px-5 pb-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {games.map((g) => (
                <Link key={g.id} href={`/app/play/${g.slug}`} className="rounded-xl bg-surface2 p-3 hover:bg-line">
                  <Gamepad2 className="h-5 w-5 text-brand-400" />
                  <p className="mt-2 text-sm font-semibold leading-tight">{g.name}</p>
                  <p className="text-xs text-muted">{g.category}</p>
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {season && (
            <Card className="p-5">
              <p className="text-sm text-muted">Season</p>
              <p className="font-display text-xl font-bold">{season.name}</p>
              <p className="text-sm text-muted mt-1">Tier {seasonProgress?.tier ?? 0} · {seasonProgress?.points ?? 0} pts</p>
              <Progress className="mt-3" value={nextTier ? ((seasonProgress?.points ?? 0) - prevPts) / (nextTier.points - prevPts) : 1} />
              <p className="text-xs text-muted mt-2">{nextTier ? `Next: ${nextTier.reward} at ${nextTier.points} pts` : "All tiers unlocked!"}</p>
              <p className="text-xs text-muted mt-1">Ends {fmtDate(season.endAt, false)}</p>
            </Card>
          )}

          <Card>
            <CardHeader title="My Segue Journey" action={<Link href="/app/journey" className="text-sm text-brand-400 hover:underline">Open</Link>} />
            <div className="px-5 pb-5"><JourneyPath milestones={milestones} compact /></div>
          </Card>

          <Card>
            <CardHeader title="Calendar" sub="Your next 14 days" />
            <div className="px-5 pb-5 text-sm">
              {cal.length ? cal.map((a) => (
                <Link key={a.id} href={`/app/activities/${a.id}`} className="flex justify-between gap-2 py-1.5 hover:text-brand-300"><span className="truncate">{a.title}</span><span className="text-muted shrink-0">{a.startAt!.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: "Asia/Kolkata" })}</span></Link>
              )) : <p className="text-muted">No registered events in the next two weeks.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent achievements" />
            <div className="px-5 pb-5 space-y-3">
              {achievements.length ? achievements.map((a) => (
                <div key={a.achievementId} className="flex items-center gap-3">
                  <div className="hex grid h-10 w-10 place-items-center bg-gradient-to-br from-brand-500 to-cyan-400"><Trophy className="h-5 w-5 text-white" /></div>
                  <div className="min-w-0"><p className="text-sm font-semibold">{a.achievement.name}</p><p className="text-xs text-muted">{relTime(a.awardedAt)}</p></div>
                  <Badge className="ml-auto" tone={a.achievement.rarity === "LEGENDARY" ? "amber" : a.achievement.rarity === "EPIC" ? "brand" : a.achievement.rarity === "RARE" ? "cyan" : "default"}>{a.achievement.rarity.toLowerCase()}</Badge>
                </div>
              )) : <p className="text-sm text-muted">Your first badge is one mission away.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Announcements" action={<Link href="/app/notifications" className="text-sm text-brand-400 hover:underline">All</Link>} />
            <div className="px-5 pb-5 space-y-3">
              {notes.length ? notes.map((n) => (
                <div key={n.id} className="flex gap-3"><Megaphone className={`h-4 w-4 mt-0.5 shrink-0 ${n.essential ? "text-amber-400" : "text-brand-400"}`} /><div><p className="text-sm font-medium">{n.title}</p><p className="text-xs text-muted line-clamp-2">{n.body}</p></div></div>
              )) : <p className="text-sm text-muted">No announcements yet.</p>}
            </div>
          </Card>
          <p className="text-xs text-muted px-1 flex gap-1.5"><Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />XP, coins and rankings are just for fun. They never affect your offer or joining date.</p>
        </div>
      </div>
    </div>
  );
}
