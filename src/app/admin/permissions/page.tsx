import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from "@/lib/permissions";
import { PageTitle } from "@/components/ui";
import { Matrix } from "./matrix";

export const metadata = { title: "Permissions" };

export default async function Permissions() {
  await staffPage("permissions.manage");
  const rows = await prisma.rolePermission.findMany();
  const roles = ["ENGAGEMENT_ADMIN", "EVENT_HOST", "EVALUATOR"] as const;
  const current = Object.fromEntries(roles.map((r) => { const own = rows.filter((x) => x.role === r).map((x) => x.permission); return [r, own.length ? own : DEFAULT_ROLE_PERMISSIONS[r]]; }));
  return (
    <div>
      <PageTitle title="Permissions" sub="Configure what each staff role can do. Super Admins always have every permission. Changes apply on the next request; all API calls re-check permissions server-side." />
      <Matrix perms={PERMISSIONS} roles={[...roles]} initial={current} />
    </div>
  );
}
