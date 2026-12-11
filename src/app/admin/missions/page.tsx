import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { MISSION_TYPES, STAGE_KINDS } from "@/lib/services/missions";
import { PageTitle, Table, Th, Td, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";
import { ActionButton } from "@/components/client";
import { fmtDate } from "@/lib/utils";
import { MissionForm } from "./form";

export const metadata = { title: "Mission Studio" };

export default async function Missions() {
  await staffPage("missions.manage");
  const [missions, seasons, achievements, activities] = await Promise.all([
    prisma.mission.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { progress: true } }, progress: { where: { completedAt: { not: null } }, select: { userId: true } } } }),
    prisma.season.findMany(), prisma.achievement.findMany({ where: { active: true } }), prisma.activity.findMany({ where: { isTemplate: false }, select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  const opts = { types: MISSION_TYPES as unknown as string[], kinds: STAGE_KINDS, seasons: seasons.map((s) => ({ id: s.id, name: s.name })), achievements: achievements.map((a) => ({ id: a.id, name: a.name })), activities: activities.map((a) => ({ id: a.id, name: a.title })) };
  void ({} as FieldDef);
  return (
    <div>
      <PageTitle title="Mission Studio" sub="Daily and weekly missions, hidden trails, multi-stage quests and surprise drops. Answers are stored hashed." action={<MissionForm opts={opts} />} />
      <Table>
        <thead><tr><Th>Mission</Th><Th>Type</Th><Th>Stages</Th><Th>Window</Th><Th className="text-right">Started</Th><Th className="text-right">Completed</Th><Th>Rewards</Th><Th /></tr></thead>
        <tbody>{missions.map((m) => (
          <tr key={m.id}>
            <Td><p className="font-medium">{m.title}</p><p className="text-xs text-muted line-clamp-1">{m.description}</p></Td>
            <Td><Badge tone={m.surpriseDrop ? "amber" : m.hidden ? "brand" : "default"}>{m.type.toLowerCase()}</Badge>{!m.active && <Badge className="ml-1">inactive</Badge>}</Td>
            <Td>{(m.stages as unknown[]).length}</Td><Td className="text-xs text-muted whitespace-nowrap">{m.startAt ? fmtDate(m.startAt) : "—"}<br />{m.endAt ? fmtDate(m.endAt) : ""}</Td>
            <Td className="text-right">{m._count.progress}</Td><Td className="text-right">{m.progress.length}{m.maxCompletions ? `/${m.maxCompletions}` : ""}</Td>
            <Td className="text-xs whitespace-nowrap">{m.xpReward} XP · {m.coinReward} coins</Td>
            <Td className="text-right whitespace-nowrap">
              {m.surpriseDrop && <ActionButton url={`/api/admin/missions/${m.id}/drop`} size="sm" variant="secondary" confirm="Notify all active candidates about this drop now?" success="Drop launched">Launch drop</ActionButton>}
              <MissionForm opts={opts} id={m.id} initial={{ ...m, stages: (m.stages as object[]).map((s) => ({ ...s, answer: "" })) } as never} />
              <ActionButton method="DELETE" url={`/api/admin/crud/mission/${m.id}`} size="sm" variant="ghost" confirm="Delete this mission and its progress?">Delete</ActionButton>
            </Td>
          </tr>
        ))}</tbody>
      </Table>
      <p className="mt-3 text-xs text-muted">Hidden missions appear only after a candidate finds the first clue (a CLUE stage). The demo hides a clue on the My Journey passport cover.</p>
    </div>
  );
}
