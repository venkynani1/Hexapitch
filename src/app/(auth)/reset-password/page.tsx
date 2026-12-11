import { findInvitation } from "@/lib/services/candidates";
import { Card } from "@/components/ui";
import { SetPasswordForm } from "../set-password-form";

export const metadata = { title: "Reset password" };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const inv = token ? await findInvitation(token) : null;
  if (!inv || inv.kind !== "RESET") {
    return (
      <Card className="p-8">
        <h1 className="text-2xl font-bold">This reset link isn't valid</h1>
        <p className="text-muted mt-2">Request a new one from the sign-in page.</p>
        <a className="inline-block mt-5 text-brand-400 hover:underline" href="/forgot-password">Request a new link</a>
      </Card>
    );
  }
  return <SetPasswordForm token={token!} name={inv.user.name.split(" ")[0]} email={inv.user.email} mode="reset" />;
}
