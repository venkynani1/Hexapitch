import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { candidateTimeline } from "@/lib/services/analytics";
import { getConfig, levelFor } from "@/lib/config";
import { PageTitle, Card, CardHeader, StatusBadge, Stat, Badge } from "@/components/ui";
import { HexAvatar } from "@/components/hex";
import { fmtDate, relTime } from "@/lib/utils";
import { CandidateEditor, AccountActions, AdjustPanel } from "./client";

export default async function CandidateDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await staffPage("candidates.view");
  const u = await prisma.user.findUnique({ where: { id: (await params).id }, include: { profile: { include: { batch: true, college: true, track: true, house: true } }, groupMemberships: { include: { group: true } }, invitations: { orderBy: { createdAt: "desc" }, take: 3 }, sessions: { where: { revokedAt: null, expiresAt: { gt: new Date() } } } } });
  if (!u || u.role !== "CANDIDATE" || !u.profile) notFound();
  const p = u.profile;
  const [timeline, options, labels, achievements, regs, emails] = await Promise.all([
    candidateTimeline(u.id),
    Promise.all([prisma.batch.findMany(), prisma.college.findMany(), prisma.track.findMany(), prisma.house.findMany()]),
    getConfig("statusLabels"),
    prisma.achievement.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.registration.findMany({ where: { userId: u.id }, include: { activity: { select: { title: true, id: true } } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.emailLog.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const lvl = levelFor(p.xp, await getConfig("levels"));
  return (
    <div className="space-y-6">
      <Link href="/admin/candidates" className="text-sm text-muted hover:text-fg">Candidates</Link>
      <div className="flex flex-wrap items-center gap-4">
        <HexAvatar avatar={p.avatar as never} name={u.name} size={56} />
        <div><PageTitle title={u.name} sub={<>{u.email} · {p.candidateCode ?? "no ID"} {u.isDemo && <Badge>Demo data</Badge>}</>} /></div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Onboarding" value={<StatusBadge status={p.onboardingStatus} label={labels[p.onboardingStatus]} />} />
        <Stat label="Account" value={<StatusBadge status={u.status} />} sub={u.accountExpiresAt ? `Expires ${fmtDate(u.accountExpiresAt, false)}` : undefined} />
        <Stat label="Level" value={`${lvl.index} · ${lvl.name}`} sub={`${p.xp} XP`} />
        <Stat label="HexaCoins" value={p.coins} />
        <Stat label="Last active" value={u.lastActiveAt ? relTime(u.lastActiveAt) : "Never"} sub={`${u.sessions.length} active sessions`} />
      </div>
      {p.deletionRequestedAt && <p className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2 text-sm">Candidate requested data deletion on {fmtDate(p.deletionRequestedAt)}. Use “Anonymise data” once confirmed.</p>}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-6">
          <Card><CardHeader title="Profile & onboarding" /><div className="px-5 pb-5">
            <CandidateEditor id={u.id} canEdit={actor.permissions.has("candidates.manage")} canStatus={actor.permissions.has("candidates.status")} labels={labels}
              initial={{ name: u.name, candidateCode: p.candidateCode ?? "", batchId: p.batchId ?? "", collegeId: p.collegeId ?? "", trackId: p.trackId ?? "", houseId: p.houseId ?? "", location: p.location ?? "", offerCategory: p.offerCategory ?? "", graduationYear: p.graduationYear?.toString() ?? "", onboardingStatus: p.onboardingStatus, expectedOnboardingDate: p.expectedOnboardingDate?.toISOString().slice(0, 10) ?? "", onboardingDateConfirmed: p.onboardingDateConfirmed, tags: p.tags.join(", ") }}
              options={{ batches: options[0], colleges: options[1], tracks: options[2], houses: options[3] }} />
          </div></Card>
          <Card><CardHeader title="Timeline" sub="Administrative and engagement interactions" />
            <ol className="px-5 pb-5 space-y-2 max-h-[480px] overflow-y-auto">
              {timeline.map((t, i) => <li key={i} className="flex gap-3 text-sm"><span className="w-28 shrink-0 text-xs text-muted pt-0.5">{fmtDate(t.at)}</span><Badge tone={t.kind === "admin" ? "amber" : t.kind === "xp" ? "cyan" : t.kind === "registration" ? "brand" : "default"}>{t.kind}</Badge><span className="flex-1">{t.text}</span></li>)}
              {!timeline.length && <li className="text-muted text-sm">No activity yet.</li>}
            </ol>
          </Card>
        </div>
        <div className="space-y-6">
          {actor.permissions.has("candidates.manage") && <Card><CardHeader title="Account" /><div className="px-5 pb-5"><AccountActions id={u.id} status={u.status} isSuper={actor.role === "SUPER_ADMIN"} /></div></Card>}
          {actor.permissions.has("xp.adjust") && <Card><CardHeader title="Adjust rewards" sub="Logged in the ledger and audit trail" /><div className="px-5 pb-5"><AdjustPanel id={u.id} achievements={achievements.map((a) => ({ id: a.id, name: a.name }))} /></div></Card>}
          <Card><CardHeader title="Groups" /><div className="px-5 pb-5 flex flex-wrap gap-1.5">{u.groupMemberships.map((g) => <Badge key={g.groupId}>{g.group.name}</Badge>)}{!u.groupMemberships.length && <p className="text-sm text-muted">None</p>}</div></Card>
          <Card><CardHeader title="Recent registrations" /><ul className="px-5 pb-5 space-y-1.5 text-sm">{regs.map((r) => <li key={r.id} className="flex justify-between gap-2"><Link href={`/admin/activities/${r.activity.id}`} className="truncate hover:text-brand-400">{r.activity.title}</Link><StatusBadge status={r.attendedAt ? "FULFILLED" : r.status} label={r.attendedAt ? "attended" : undefined} /></li>)}{!regs.length && <li className="text-muted">None</li>}</ul></Card>
          <Card><CardHeader title="Emails" /><ul className="px-5 pb-5 space-y-1.5 text-sm">{emails.map((e) => <li key={e.id} className="flex justify-between gap-2"><span className="truncate">{e.subject}</span><StatusBadge status={e.status} /></li>)}{!emails.length && <li className="text-muted">None</li>}</ul></Card>
        </div>
      </div>
    </div>
  );
}
