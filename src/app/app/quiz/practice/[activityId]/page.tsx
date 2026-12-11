import { candidatePage } from "@/lib/page-auth";
import { Practice } from "./practice";

export const metadata = { title: "Practice quiz" };

export default async function Page({ params }: { params: Promise<{ activityId: string }> }) {
  await candidatePage();
  return <Practice activityId={(await params).activityId} />;
}
