import { redirect } from "next/navigation";
import { getActor, type Actor } from "./auth";
import type { Permission } from "./permissions";

export async function candidatePage(): Promise<Actor> {
  const a = await getActor();
  if (!a) redirect("/login");
  if (a.mustResetPassword) redirect("/change-password");
  if (a.role !== "CANDIDATE") redirect("/admin");
  return a;
}

export async function staffPage(...perms: Permission[]): Promise<Actor> {
  const a = await getActor();
  if (!a) redirect("/login");
  if (a.mustResetPassword) redirect("/change-password");
  if (a.role === "CANDIDATE") redirect("/app");
  if (perms.length && !perms.some((p) => a.permissions.has(p))) redirect("/admin?denied=1");
  return a;
}

export const homeFor = (role: string) => (role === "CANDIDATE" ? "/app" : role === "EVALUATOR" ? "/admin/evaluations" : role === "EVENT_HOST" ? "/admin/live" : "/admin");
