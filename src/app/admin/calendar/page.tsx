import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { PageTitle, Card, buttonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata = { title: "Event calendar" };
const TZ = "Asia/Kolkata";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const actor = await staffPage("activities.manage", "activities.host");
  const { m } = await searchParams;
  const base = m ? new Date(`${m}-01T00:00:00+05:30`) : new Date();
  const y = Number(base.toLocaleString("en-CA", { year: "numeric", timeZone: TZ })), mo = Number(base.toLocaleString("en-CA", { month: "numeric", timeZone: TZ })) - 1;
  const first = new Date(Date.UTC(y, mo, 1)), last = new Date(Date.UTC(y, mo + 1, 0));
  const acts = await prisma.activity.findMany({
    where: { isTemplate: false, startAt: { gte: new Date(first.getTime() - 86400_000), lte: new Date(last.getTime() + 2 * 86400_000) }, ...(actor.permissions.has("activities.manage") ? {} : { staff: { some: { userId: actor.id } } }) },
    orderBy: { startAt: "asc" },
  });
  const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
  const byDay = new Map<string, typeof acts>();
  for (const a of acts) { const k = dayKey(a.startAt!); byDay.set(k, [...(byDay.get(k) ?? []), a]); }
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((lead + last.getUTCDate()) / 7) * 7 }, (_, i) => { const d = i - lead + 1; return d >= 1 && d <= last.getUTCDate() ? d : null; });
  const mm = (o: number) => { const d = new Date(Date.UTC(y, mo + o, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const today = dayKey(new Date());
  return (
    <div>
      <PageTitle title="Event calendar" sub={first.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })} action={<><Link href={`/admin/calendar?m=${mm(-1)}`} className={buttonClass("secondary", "sm")}>Previous</Link><Link href="/admin/calendar" className={buttonClass("ghost", "sm")}>Today</Link><Link href={`/admin/calendar?m=${mm(1)}`} className={buttonClass("secondary", "sm")}>Next</Link></>} />
      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line text-xs text-muted">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-2 py-2">{d}</div>)}</div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const k = d ? `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
            const items = d ? byDay.get(k) ?? [] : [];
            return (
              <div key={i} className={cn("min-h-[110px] border-b border-r border-line p-1.5", !d && "bg-surface2/40")}>
                {d && <p className={cn("text-xs mb-1", k === today ? "inline-grid h-5 w-5 place-items-center rounded-full bg-brand-500 text-white" : "text-muted")}>{d}</p>}
                <div className="space-y-1">{items.slice(0, 4).map((a) => (
                  <Link key={a.id} href={`/admin/activities/${a.id}`} title={a.title} className={cn("block truncate rounded px-1.5 py-0.5 text-[11px]", a.status === "LIVE" ? "bg-rose-500/20" : a.status === "DRAFT" ? "bg-surface2 text-muted" : ACTIVITY_TYPE_META[a.type].group === "Build" ? "bg-cyan-500/15" : "bg-brand-500/15")}>
                    {a.startAt!.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TZ })} {a.title}
                  </Link>
                ))}{items.length > 4 && <p className="text-[11px] text-muted">+{items.length - 4} more</p>}</div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
