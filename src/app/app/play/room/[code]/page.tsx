import { candidatePage } from "@/lib/page-auth";
import { Room } from "@/components/games/room";

export const metadata = { title: "Game room" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  await candidatePage();
  return <Room code={(await params).code.toUpperCase()} />;
}
