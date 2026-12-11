import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACTIVITY_TYPE_META } from "@/lib/services/activities";
import { activityFormOptions } from "@/lib/activity-form-data";
import { PageTitle } from "@/components/ui";
import { ActivityWizard } from "../wizard";
import { toWizardValues } from "../values";

export const metadata = { title: "New activity" };

export default async function NewActivity({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  await staffPage("activities.manage");
  const { template } = await searchParams;
  const tpl = template ? await prisma.activity.findUnique({ where: { id: template }, include: { staff: true } }) : null;
  return (
    <div>
      <PageTitle title={tpl ? `New from template: ${tpl.templateName ?? tpl.title}` : "New activity"} sub="No code changes needed — configure, preview and publish." />
      <ActivityWizard meta={ACTIVITY_TYPE_META} options={await activityFormOptions()} initial={tpl ? { ...toWizardValues(tpl), registrationOpensAt: "", registrationDeadline: "", startAt: "", endAt: "" } : undefined} />
    </div>
  );
}
