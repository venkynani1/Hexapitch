import { staffPage } from "@/lib/page-auth";
import { getAllConfig } from "@/lib/config";
import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { PageTitle, Card, CardHeader, Badge } from "@/components/ui";
import { CrudForm, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { DemoReset } from "./reset";

export const metadata = { title: "Platform settings" };

const SECTIONS: { key: string; title: string; sub?: string; fields: FieldDef[]; map?: (v: Record<string, unknown>) => Record<string, unknown> }[] = [
  { key: "branding", title: "Branding", fields: [{ name: "platformName", label: "Platform name", type: "text" }, { name: "edition", label: "Edition", type: "text" }, { name: "tagline", label: "Tagline", type: "text", full: true }, { name: "supportEmail", label: "Support email", type: "text" }] },
  { key: "levels", title: "Levels", sub: "XP needed for each progression title", fields: [{ name: "levels", label: "Levels", type: "rows", columns: [{ name: "name", label: "Title", type: "text" }, { name: "xp", label: "XP needed", type: "number" }] }] },
  { key: "engagement", title: "Engagement", fields: [{ name: "inactiveDays", label: "Inactive after (days)", type: "number" }, { name: "highlyEngagedEventsPerWeek", label: "Highly engaged: actions per week", type: "number" }, { name: "welcomeXp", label: "Welcome XP", type: "number" }, { name: "welcomeCoins", label: "Welcome HexaCoins", type: "number" }, { name: "dailyStreakXp", label: "Daily check-in XP", type: "number" }] },
  { key: "houses", title: "Houses", fields: [{ name: "normaliseScores", label: "Normalise house scores per member", type: "checkbox" }, { name: "autoAssign", label: "Auto-assign new candidates to the smallest house", type: "checkbox" }] },
  { key: "community", title: "Community", fields: [{ name: "postsPerMinute", label: "Max posts per minute per candidate", type: "number" }, { name: "blockedWords", label: "Blocked words (comma separated)", type: "text", full: true }, { name: "guidelines", label: "Community guidelines", type: "textarea" }] },
  { key: "privacy", title: "Privacy & retention", fields: [{ name: "consentText", label: "Consent & privacy notice (shown at activation)", type: "textarea" }, { name: "retentionDays", label: "Keep engagement logs for (days)", type: "number" }] },
  { key: "auth", title: "Sign-in & security", fields: [{ name: "allowTempPasswords", label: "Use emailed temporary passwords instead of activation links", type: "checkbox", hint: "Activation links are recommended" }, { name: "maxFailedLogins", label: "Lock after failed sign-ins", type: "number" }, { name: "lockMinutes", label: "Lock duration (minutes)", type: "number" }] },
  { key: "statusLabels", title: "Onboarding status labels", sub: "Statuses are fixed; their display names are configurable", fields: ["INVITED", "ACCOUNT_ACTIVATED", "AWAITING_ONBOARDING", "ONBOARDING_CONFIRMED", "ONBOARDED", "DEFERRED", "WITHDRAWN", "INACTIVE"].map((s) => ({ name: s, label: s, type: "text" as const })) },
];

export default async function Settings() {
  await staffPage("settings.manage");
  const cfg = await getAllConfig();
  const realCandidates = await prisma.user.count({ where: { role: "CANDIDATE", isDemo: false } });
  return (
    <div className="space-y-6">
      <PageTitle title="Platform settings" />
      <div className="grid gap-6 xl:grid-cols-2">
        {SECTIONS.map((s) => {
          const value = (cfg as Record<string, unknown>)[s.key];
          const initial = s.key === "levels" ? { levels: value } : s.key === "community" ? { ...(value as object), blockedWords: ((value as { blockedWords: string[] }).blockedWords ?? []).join(", ") } : (value as Record<string, unknown>);
          return <Card key={s.key}><CardHeader title={s.title} sub={s.sub} /><div className="px-5 pb-5"><CrudForm fields={s.fields} initial={initial} endpoint={`/api/admin/settings?key=${s.key}`} method="POST" submitLabel="Save" /></div></Card>;
        })}
        <Card><CardHeader title="Environment" sub="Set through environment variables (see .env.example)" />
          <dl className="px-5 pb-5 space-y-1.5 text-sm">{[["Email", env.smtpHost ? `SMTP ${env.smtpHost}` : "Outbox only (no SMTP)"], ["File storage", env.storageDriver], ["AI provider", env.llmUrl ? env.llmModel : "Offline templates"], ["Demo mode", env.demoMode ? "On" : "Off"], ["App URL", env.appUrl]].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
        </Card>
        <Card><CardHeader title="Data retention" />
          <div className="px-5 pb-5 space-y-3 text-sm"><p className="text-muted">Deletes engagement events and email bodies older than the retention period. Ledgers and audit logs are kept.</p><ActionButton url="/api/admin/retention" variant="secondary" confirm="Purge data older than the retention period?" success="Retention applied">Apply retention now</ActionButton></div>
        </Card>
        {env.demoMode && (
          <Card className="border-amber-500/40"><CardHeader title="Demonstration data" action={<Badge tone="amber">Demo mode</Badge>} />
            <div className="px-5 pb-5 space-y-3 text-sm">
              <p className="text-muted">Wipes the database and restores the fictional demo data set (200 candidates, events, quizzes, history). {realCandidates > 0 ? `Disabled: ${realCandidates} non-demo candidates exist.` : ""}</p>
              <DemoReset disabled={realCandidates > 0} />
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
