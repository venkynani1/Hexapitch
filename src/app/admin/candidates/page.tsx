import Link from "next/link";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { candidateWhere, type CandidateQuery } from "@/lib/candidate-query";
import { getConfig } from "@/lib/config";
import { PageTitle, buttonClass } from "@/components/ui";
import { CandidateTable } from "./table";

export const metadata = { title: "Candidates" };
const PER = 50;

export default async function Candidates({ searchParams }: { searchParams: Promise<CandidateQuery> }) {
  const actor = await staffPage("candidates.view");
  const f = await searchParams;
  const page = Math.max(1, Number(f.page ?? 1));
  const where = candidateWhere(f);
  const [rows, total, batches, colleges, tracks, houses, groups, labels] = await Promise.all([
    prisma.user.findMany({ where, include: { profile: { include: { batch: true, college: true, house: true, track: true } } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER }),
    prisma.user.count({ where }),
    prisma.batch.findMany({ orderBy: { name: "asc" } }), prisma.college.findMany({ orderBy: { name: "asc" } }), prisma.track.findMany({ orderBy: { name: "asc" } }),
    prisma.house.findMany(), prisma.candidateGroup.findMany({ orderBy: { name: "asc" } }), getConfig("statusLabels"),
  ]);
  const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && k !== "page") as [string, string][]).toString();
  return (
    <div>
      <PageTitle title="Candidates" sub={`${total.toLocaleString()} matching candidates`} action={<>
        {actor.permissions.has("candidates.manage") && <Link href="/admin/import" className={buttonClass("primary")}>Bulk upload</Link>}
        <a href={`/api/admin/candidates/export?${qs}`} className={buttonClass("secondary")}>Export Excel</a>
      </>} />
      <CandidateTable
        rows={rows.map((u) => ({ id: u.id, name: u.name, email: u.email, account: u.status, status: u.profile?.onboardingStatus ?? "INVITED", code: u.profile?.candidateCode ?? "", batch: u.profile?.batch?.name ?? "", college: u.profile?.college?.name ?? "", house: u.profile?.house?.name ?? "", houseColor: u.profile?.house?.color ?? "", xp: u.profile?.xp ?? 0, lastActive: u.lastActiveAt?.toISOString() ?? null, deletion: !!u.profile?.deletionRequestedAt }))}
        filters={f} options={{ batches, colleges, tracks, houses, groups }} statusLabels={labels}
        page={page} pages={Math.ceil(total / PER)} canManage={actor.permissions.has("candidates.manage")} canStatus={actor.permissions.has("candidates.status")}
      />
    </div>
  );
}
