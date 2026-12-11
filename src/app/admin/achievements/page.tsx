import { prisma } from "@/lib/db";
import { staffPage } from "@/lib/page-auth";
import { ACHIEVEMENT_CRITERIA } from "@/lib/services/gamification";
import { PageTitle, Table, Th, Td, Badge } from "@/components/ui";
import { CrudModal, type FieldDef } from "@/components/admin/crud-form";

export const metadata = { title: "Achievements" };
const FIELDS: FieldDef[] = [
  { name: "key", label: "Key", type: "text", required: true, hint: "lowercase_with_underscores" }, { name: "name", label: "Name", type: "text", required: true },
  { name: "description", label: "Description", type: "textarea", required: true },
  { name: "rarity", label: "Rarity", type: "select", options: ["COMMON", "RARE", "EPIC", "LEGENDARY"].map((r) => ({ value: r, label: r.toLowerCase() })) },
  { name: "criteriaType", label: "Unlocks when the candidate…", type: "select", options: Object.entries(ACHIEVEMENT_CRITERIA).map(([value, label]) => ({ value, label })) },
  { name: "threshold", label: "Threshold (N)", type: "number" }, { name: "xpBonus", label: "Bonus XP", type: "number" }, { name: "coinBonus", label: "Bonus HexaCoins", type: "number" },
  { name: "active", label: "Active", type: "checkbox" },
];

export default async function Achievements() {
  await staffPage("missions.manage");
  const list = await prisma.achievement.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { awards: true } } } });
  return (
    <div>
      <PageTitle title="Achievements" sub="Badges unlock automatically when their condition is met. Manual badges are awarded from a candidate's page." action={<CrudModal label="New achievement" title="New achievement" entity="achievement" fields={FIELDS} initial={{ rarity: "COMMON", criteriaType: "ACTIVITIES_COMPLETED", threshold: 1, xpBonus: 25, coinBonus: 10, active: true }} />} />
      <Table><thead><tr><Th>Badge</Th><Th>Rarity</Th><Th>Condition</Th><Th className="text-right">Awarded</Th><Th>Bonus</Th><Th /></tr></thead>
        <tbody>{list.map((a) => { const c = a.criteria as { type: string; threshold?: number }; return (
          <tr key={a.id}><Td><p className="font-medium">{a.name}</p><p className="text-xs text-muted">{a.description}</p></Td><Td><Badge tone={a.rarity === "LEGENDARY" ? "amber" : a.rarity === "EPIC" ? "brand" : a.rarity === "RARE" ? "cyan" : "default"}>{a.rarity.toLowerCase()}</Badge></Td>
            <Td className="text-sm">{ACHIEVEMENT_CRITERIA[c.type as keyof typeof ACHIEVEMENT_CRITERIA]?.replace("N", String(c.threshold ?? 1))}</Td><Td className="text-right">{a._count.awards}</Td><Td className="text-xs">{a.xpBonus} XP · {a.coinBonus} coins</Td>
            <Td><CrudModal label="Edit" title="Edit achievement" size="sm" variant="ghost" entity="achievement" id={a.id} fields={FIELDS} initial={{ ...a, criteriaType: c.type, threshold: c.threshold ?? 1 }} /></Td></tr>
        ); })}</tbody>
      </Table>
    </div>
  );
}
