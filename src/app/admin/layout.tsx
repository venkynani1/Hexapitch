import { staffPage } from "@/lib/page-auth";
import { AdminShell } from "@/components/admin/shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await staffPage();
  return <AdminShell user={{ name: actor.name, role: actor.role }} perms={[...actor.permissions]}>{children}</AdminShell>;
}
