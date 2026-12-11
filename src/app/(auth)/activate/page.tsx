import { findInvitation } from "@/lib/services/candidates";
import { getConfig } from "@/lib/config";
import { Card } from "@/components/ui";
import { SetPasswordForm } from "../set-password-form";

export const metadata = { title: "Activate your account" };

export default async function Activate({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const inv = token ? await findInvitation(token) : null;
  if (!inv || inv.kind !== "ACTIVATION") {
    return (
      <Card className="p-8">
        <h1 className="text-2xl font-bold">This activation link isn't valid</h1>
        <p className="text-muted mt-2">It may have expired or already been used. Ask the Segue engagement team to resend your invitation, or sign in if you've already activated.</p>
        <a className="inline-block mt-5 text-brand-400 hover:underline" href="/login">Go to sign in</a>
      </Card>
    );
  }
  const privacy = await getConfig("privacy");
  return <SetPasswordForm token={token!} name={inv.user.name.split(" ")[0]} email={inv.user.email} mode="activate" consentText={privacy.consentText} />;
}
