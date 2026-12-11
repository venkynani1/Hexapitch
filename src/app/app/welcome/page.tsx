import { redirect } from "next/navigation";
import { candidatePage } from "@/lib/page-auth";
import { candidateContext } from "@/lib/candidate";
import { prisma } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { WelcomeFlow } from "./flow";

export const metadata = { title: "Welcome" };

export default async function Welcome() {
  const actor = await candidatePage();
  const ctx = await candidateContext(actor.id);
  if (ctx.profile.welcomeCompletedAt) redirect("/app");
  const [eng, members] = await Promise.all([getConfig("engagement"), ctx.profile.houseId ? prisma.candidateProfile.count({ where: { houseId: ctx.profile.houseId } }) : 0]);
  return (
    <WelcomeFlow
      firstName={ctx.profile.user.name.split(" ")[0]}
      suggestedName={ctx.profile.displayName ?? ctx.profile.user.name.split(" ")[0]}
      house={ctx.profile.house ? { name: ctx.profile.house.name, color: ctx.profile.house.color, motto: ctx.profile.house.motto, members } : null}
      batch={ctx.profile.batch?.name ?? null}
      welcomeXp={eng.welcomeXp} welcomeCoins={eng.welcomeCoins}
    />
  );
}
