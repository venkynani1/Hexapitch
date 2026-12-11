import Link from "next/link";
import { Award, Download, Gamepad2, GraduationCap, Medal, Upload } from "lucide-react";
import { candidatePage } from "@/lib/page-auth";
import { passportData } from "@/lib/passport";
import { PageTitle, Card, CardHeader, Badge, Stat, buttonClass } from "@/components/ui";
import { HexAvatar, HouseChip, LevelHex } from "@/components/hex";
import { JourneyPath } from "@/components/candidate/journey";
import { fmtDate, cn } from "@/lib/utils";
import { ClueHex } from "./clue";

export const metadata = { title: "My Journey" };

export default async function Journey() {
  const actor = await candidatePage();
  const d = await passportData(actor.id);
  const p = d.profile;
  const tiers = (d.season?.tiers as { tier: number; points: number; reward: string }[] | undefined) ?? [];
  const pts = d.seasonProgress?.points ?? 0;
  return (
    <div className="space-y-6">
      <PageTitle title="My Journey" sub="Your Digital Segue Passport — everything you've done before Day One." action={<a href="/api/me/passport" className={buttonClass("secondary")}><Download className="h-4 w-4" />Download PDF</a>} />

      {/* Passport cover */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-navy-800 via-[#1d1356] to-navy-900 p-6 md:p-8 text-white">
        <ClueHex />
        <div className="flex flex-col md:flex-row gap-6 md:items-center">
          <HexAvatar avatar={p.avatar as never} name={d.name} size={96} />
          <div className="flex-1">
            <p className="text-sm text-white/60">Digital Segue Passport</p>
            <h2 className="text-3xl font-bold">{p.displayName ?? d.name}</h2>
            <p className="text-white/80">{p.user.name}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/70">
              <HouseChip name={p.house ? `House ${p.house.name}` : null} color={p.house?.color} />
              {p.batch && <span>{p.batch.name}</span>}{p.track && <span>{p.track.name}</span>}{p.college && <span>{p.college.name}</span>}
            </div>
          </div>
          <LevelHex level={d.level.index} progress={d.level.progress} label={d.level.name} size={100} />
        </div>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Activities" value={d.activities.length} />
        <Stat label="Achievements" value={d.achievements.length} />
        <Stat label="Games played" value={d.games.reduce((a, g) => a + g.plays, 0)} />
        <Stat label="House contribution" value={`${p.houseContribution.toLocaleString()} XP`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1"><CardHeader title="My Segue Journey" /><div className="px-5 pb-5"><JourneyPath milestones={d.milestones} /></div></Card>

        <div className="lg:col-span-2 space-y-6">
          {d.season && (
            <Card className="p-5">
              <div className="flex flex-wrap justify-between gap-2"><div><p className="text-sm text-muted">Season journey</p><p className="font-display text-xl font-bold">{d.season.name}</p></div><p className="text-sm text-muted">{pts} pts · ends {fmtDate(d.season.endAt, false)}</p></div>
              {d.season.storyline && <p className="mt-2 text-sm text-muted">{d.season.storyline}</p>}
              <ol className="mt-5 flex items-center gap-0 overflow-x-auto scrollbar-none pb-2" aria-label="Season tiers">
                {tiers.map((t, i) => {
                  const done = pts >= t.points;
                  const next = !done && (i === 0 || pts >= tiers[i - 1].points);
                  return (
                    <li key={t.tier} className="flex items-center shrink-0">
                      {i > 0 && <span className={cn("h-1 w-6 md:w-10", done ? "bg-cyan-400" : "bg-line")} aria-hidden />}
                      <div className="flex w-24 flex-col items-center text-center">
                        <span className={cn("hex grid h-14 w-14 place-items-center font-display text-lg font-bold", done ? "bg-gradient-to-br from-brand-500 to-cyan-400 text-white" : next ? "bg-surface2 text-cyan-300 ring-2 ring-cyan-400" : "bg-surface2 text-muted")}>{t.tier}</span>
                        <span className="mt-1.5 text-[11px] leading-tight text-muted">{t.reward}</span>
                        <span className="text-[11px] text-muted">{t.points} pts</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Card>
          )}

          <Card id="achievements"><CardHeader title="Achievements" sub="Participation badges — not formal technical certifications" />
            <div className="px-5 pb-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {d.achievements.length ? d.achievements.map((a) => (
                <div key={a.achievementId} className="rounded-xl border border-line p-3 text-center">
                  <div className={cn("hex mx-auto grid h-12 w-12 place-items-center", a.achievement.rarity === "LEGENDARY" ? "bg-gradient-to-br from-amber-400 to-rose-500" : a.achievement.rarity === "EPIC" ? "bg-gradient-to-br from-brand-500 to-fuchsia-500" : a.achievement.rarity === "RARE" ? "bg-gradient-to-br from-cyan-500 to-blue-600" : "bg-surface2")}><Medal className="h-6 w-6 text-white" /></div>
                  <p className="mt-2 text-sm font-semibold">{a.achievement.name}</p><p className="text-xs text-muted">{fmtDate(a.awardedAt, false)}</p>
                </div>
              )) : <p className="text-sm text-muted col-span-full">No badges yet.</p>}
            </div>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card><CardHeader title="Activities & events" />
              <ul className="px-5 pb-5 space-y-2 text-sm">{d.activities.slice(0, 10).map((a, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{a.title}</span><span className="text-muted shrink-0">{a.rank && a.rank <= 3 ? `#${a.rank} · ` : ""}{fmtDate(a.at, false)}</span></li>)}{!d.activities.length && <li className="text-muted">Nothing yet.</li>}</ul>
            </Card>
            <Card><CardHeader title="Games" />
              <ul className="px-5 pb-5 space-y-2 text-sm">{d.games.map((g) => <li key={g.name} className="flex justify-between"><span className="flex items-center gap-2"><Gamepad2 className="h-4 w-4 text-muted" />{g.name}</span><span className="text-muted">{g.plays} plays · best {g.best}</span></li>)}{!d.games.length && <li className="text-muted">No games yet.</li>}</ul>
            </Card>
            <Card><CardHeader title="Learning milestones" />
              <ul className="px-5 pb-5 space-y-2 text-sm">{d.learning.map((l) => <li key={l.resourceId} className="flex gap-2"><GraduationCap className="h-4 w-4 text-muted shrink-0 mt-0.5" />{l.resource.title}</li>)}{!d.learning.length && <li className="text-muted">Visit the Learning Hub to start.</li>}</ul>
            </Card>
            <Card><CardHeader title="Project submissions" />
              <ul className="px-5 pb-5 space-y-2 text-sm">{d.submissions.map((s) => <li key={s.id} className="flex justify-between gap-2"><span className="flex gap-2 truncate"><Upload className="h-4 w-4 text-muted shrink-0 mt-0.5" />{s.activity.title}</span>{s.finalScore != null && <Badge tone="green">{s.finalScore}</Badge>}</li>)}{!d.submissions.length && <li className="text-muted">No submissions yet.</li>}</ul>
            </Card>
          </div>
          {d.certificates.length > 0 && (
            <Card><CardHeader title="Certificates" />
              <ul className="px-5 pb-5 space-y-2">{d.certificates.map((c) => <li key={c.id}><Link href={`/app/certificates/${c.code}`} className="flex items-center gap-2 text-sm hover:text-brand-300"><Award className="h-4 w-4 text-amber-300" />{c.title}<Badge className="ml-auto">{c.kind === "WINNER" ? "Winner" : "Participation"}</Badge></Link></li>)}</ul>
            </Card>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">Badges and participation certificates recognise engagement in optional HexaVerse activities. They are not formally verified technical competencies.</p>
    </div>
  );
}
