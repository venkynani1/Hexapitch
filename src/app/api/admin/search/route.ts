import { prisma } from "@/lib/db";
import { route } from "@/lib/api";

export const GET = route(async ({ req, actor }) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return [];
  const out: { label: string; sub: string; href: string }[] = [];
  if (actor.permissions.has("candidates.view")) {
    const users = await prisma.user.findMany({ where: { role: "CANDIDATE", OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { profile: { candidateCode: { contains: q, mode: "insensitive" } } }] }, take: 6, include: { profile: true } });
    out.push(...users.map((u) => ({ label: u.name, sub: u.profile?.candidateCode ?? u.email, href: `/admin/candidates/${u.id}` })));
  }
  if (actor.permissions.has("activities.manage")) {
    const acts = await prisma.activity.findMany({ where: { title: { contains: q, mode: "insensitive" } }, take: 6 });
    out.push(...acts.map((a) => ({ label: a.title, sub: "Activity", href: `/admin/activities/${a.id}` })));
  }
  return out;
}, { roles: ["SUPER_ADMIN", "ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"] });
