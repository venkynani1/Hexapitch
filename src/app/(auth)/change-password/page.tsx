import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SetPasswordForm } from "../set-password-form";

export default async function ChangePassword() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return <SetPasswordForm name={u.name} email={u.email} mode="change" />;
}
