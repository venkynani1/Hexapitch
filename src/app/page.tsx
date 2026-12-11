import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth";
import { homeFor } from "@/lib/page-auth";

export default async function Root() {
  const a = await getActor();
  redirect(a ? homeFor(a.role) : "/login");
}
