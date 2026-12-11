import { route } from "@/lib/api";
import { ENTITIES, crudCreate } from "@/lib/services/crud";
import { assertPermission } from "@/lib/auth";
import { notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const POST = route<{ entity: string }>(async ({ req, actor, params }) => {
  const e = ENTITIES[params.entity];
  if (!e) throw notFound();
  assertPermission(actor, e.perm);
  const created = await crudCreate(params.entity, await req.json());
  await audit(actor.id, `${params.entity}.create`, e.label, created.id);
  return created;
});
