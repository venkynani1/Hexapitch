import { staffPage } from "@/lib/page-auth";
import { PageTitle, Card } from "@/components/ui";
import { FileSpreadsheet } from "lucide-react";

export const metadata = { title: "Reports" };
const REPORTS = [
  { href: "/api/admin/reports/engagement", title: "Engagement summary", body: "Per-candidate activation, last active, registrations, attendance, XP, learning and community counts." },
  { href: "/api/admin/candidates/export", title: "Candidate directory", body: "All candidates with batch, college, track, house and official status." },
  { href: "/api/admin/reports/activities", title: "Activity report", body: "Every activity with registrations, attendance, conversion, submissions and feedback." },
  { href: "/api/admin/reports/leaderboard", title: "Leaderboards", body: "Global XP, house standings and season standings (recreational)." },
  { href: "/api/admin/reports/ledger", title: "XP & HexaCoin ledger", body: "Complete transaction history for audit." },
];

export default async function Reports() {
  await staffPage("analytics.view");
  return (
    <div>
      <PageTitle title="Reports" sub="Excel exports calculated from live data. Formal assessments are kept separate from these recreational records." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{REPORTS.map((r) => <a key={r.href} href={r.href}><Card className="p-5 h-full hover:border-brand-500/50"><FileSpreadsheet className="h-6 w-6 text-brand-400" /><p className="mt-3 font-display font-semibold">{r.title}</p><p className="text-sm text-muted mt-1">{r.body}</p></Card></a>)}</div>
    </div>
  );
}
