import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ROLE_LABEL, PERMISSIONS } from "@/lib/permissions";
import { PageTitle, Table, Th, Td, StatusBadge, Badge } from "@/components/ui";
import { relTime } from "@/lib/utils";
import { NewAdmin, AdminRowActions } from "./client";

export const metadata = { title: "Admin users" };

export default async function Admins() {
  const actor = await staffPage("admins.manage");
  const admins = await prisma.user.findMany({ where: { role: { not: "CANDIDATE" } }, orderBy: [{ role: "asc" }, { name: "asc" }], include: { permissionOverrides: true } });
  return (
    <div>
      <PageTitle title="Admin users" sub="Staff accounts are invited by email and set their own passwords." action={<NewAdmin canSuper={actor.role === "SUPER_ADMIN"} />} />
      <Table><thead><tr><Th>Name</Th><Th>Role</Th><Th>Status</Th><Th>Overrides</Th><Th>Last login</Th><Th /></tr></thead>
        <tbody>{admins.map((a) => <tr key={a.id}><Td><p className="font-medium">{a.name}</p><p className="text-xs text-muted">{a.email}</p>{a.isDemo && <Badge>demo</Badge>}</Td><Td>{ROLE_LABEL[a.role]}</Td><Td><StatusBadge status={a.status} /></Td>
          <Td className="text-xs">{a.permissionOverrides.map((o) => <span key={o.permission} className={o.granted ? "text-emerald-500" : "text-rose-500"}>{o.granted ? "+" : "−"}{o.permission} </span>)}</Td><Td className="text-muted">{a.lastLoginAt ? relTime(a.lastLoginAt) : "never"}</Td>
          <Td>{a.id !== actor.id && (a.role !== "SUPER_ADMIN" || actor.role === "SUPER_ADMIN") && <AdminRowActions id={a.id} status={a.status} role={a.role} overrides={a.permissionOverrides.map((o) => ({ permission: o.permission, granted: o.granted }))} perms={PERMISSIONS} canSuper={actor.role === "SUPER_ADMIN"} />}</Td></tr>)}</tbody></Table>
    </div>
  );
}
