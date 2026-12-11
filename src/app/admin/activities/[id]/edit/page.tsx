import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { activityFormOptions } from "@/lib/activity-form-data";
import { PageTitle } from "@/components/ui";
import { ActivityWizard } from "../../wizard";
import { toWizardValues } from "../../values";

export default async function EditActivity({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("activities.manage");
  const a = await prisma.activity.findUnique({ where: { id: (await params).id }, include: { staff: true, invites: true } });
  if (!a) notFound();
  const invited = a.inviteOnly ? (await prisma.user.findMany({ where: { id: { in: a.invites.map((i) => i.userId) } }, select: { email: true } })).map((u) => u.email).join("\n") : "";
  return (
    <div>
      <PageTitle title={`Edit: ${a.title}`} />
      <ActivityWizard meta={ACTIVITY_TYPE_META} options={await activityFormOptions()} initial={toWizardValues(a, invited)} id={a.id} status={a.isTemplate ? undefined : a.status} />
    </div>
  );
}
