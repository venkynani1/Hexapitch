import { route } from "@/lib/api";
import { ENTITIES, crudUpdate, crudDelete } from "@/lib/services/crud";
import { assertPermission } from "@/lib/auth";
import { notFound } from "@/lib/errors";
import { audit } from "@/lib/audit";

export const PATCH = route<{ entity: string; id: string }>(async ({ req, actor, params }) => {
  const e = ENTITIES[params.entity];
  if (!e) throw notFound();
  assertPermission(actor, e.perm);
  const updated = await crudUpdate(params.entity, params.id, await req.json());
  await audit(actor.id, `${params.entity}.update`, e.label, params.id);
  return updated;
});

export const DELETE = route<{ entity: string; id: string }>(async ({ actor, params }) => {
  const e = ENTITIES[params.entity];
  if (!e) throw notFound();
  assertPermission(actor, e.perm);
  await crudDelete(params.entity, params.id);
  await audit(actor.id, `${params.entity}.delete`, e.label, params.id);
  return { ok: true };
});
