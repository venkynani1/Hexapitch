import { staffPage } from "@/lib/page-auth";
import { Spectator } from "./spectator";

export const metadata = { title: "Projector" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await staffPage("activities.host", "activities.manage", "quizzes.manage");
  return <Spectator sessionId={(await params).id} />;
}
