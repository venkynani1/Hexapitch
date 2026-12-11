import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { candidateContext } from "@/lib/candidate";
import { getConfig } from "@/lib/config";
import { PageTitle, Card, CardHeader } from "@/components/ui";
import { ProfileForm, PrivacyPanel } from "./forms";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const actor = await candidatePage();
  const ctx = await candidateContext(actor.id);
  const p = ctx.profile;
  const owned = await prisma.reward.findMany({ where: { id: { in: p.ownedItems } } });
  const squad = await prisma.squadProfile.findUnique({ where: { userId: actor.id } });
  const privacy = await getConfig("privacy");
  return (
    <div className="space-y-6">
      <PageTitle title="Profile" sub="How you appear in HexaVerse. Your email and phone number are never shown to other candidates." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 p-5 md:p-6">
          <ProfileForm initial={{ displayName: p.displayName ?? "", bio: p.bio ?? "", avatar: (p.avatar as { emoji: string; color: string; accessory?: string }) ?? { emoji: "🦊", color: "#7c3aed" }, showOnLeaderboard: p.showOnLeaderboard, profileTheme: p.profileTheme, notificationPrefs: (p.notificationPrefs as { emailRecreational?: boolean }) ?? {}, squad: squad ? { interests: squad.interests, games: squad.games, skills: squad.skills, availability: squad.availability ?? "", lookingForTeam: squad.lookingForTeam, note: squad.note ?? "" } : null }}
            themes={owned.filter((o) => o.category === "THEME").map((o) => ({ id: o.id, name: o.name }))}
            accessories={owned.filter((o) => o.category === "AVATAR").map((o) => o.name.match(/\p{Extended_Pictographic}/u)?.[0]).filter(Boolean) as string[]} />
        </Card>
        <div className="space-y-6">
          <Card><CardHeader title="Account" />
            <dl className="px-5 pb-5 space-y-2 text-sm">
              {[["Name", p.user.name], ["Email", p.user.email], ["Candidate ID", p.candidateCode ?? "—"], ["Batch", p.batch?.name ?? "—"], ["Track", p.track?.name ?? "—"], ["College", p.college?.name ?? "—"], ["House", p.house?.name ?? "—"]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right break-all">{v}</dd></div>)}
            </dl>
            <p className="px-5 pb-5 text-xs text-muted">Something wrong here? Contact the Segue engagement team — official details are managed by them.</p>
          </Card>
          <Card><CardHeader title="Privacy & data" /><div className="px-5 pb-5"><PrivacyPanel requested={!!p.deletionRequestedAt} consentText={privacy.consentText} /></div></Card>
        </div>
      </div>
    </div>
  );
}
