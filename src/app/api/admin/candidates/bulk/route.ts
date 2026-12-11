import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { assertPermission, revokeAllSessions } from "@/lib/auth";
import { sendActivation, setAccountActive, setAccountExpiry, setOnboardingStatus, pickBalancedHouse } from "@/lib/services/candidates";
import { audit } from "@/lib/audit";
import { badRequest } from "@/lib/errors";

export const POST = route(async ({ req, actor }) => {
  const { ids, action, value } = await body(req, z.object({ ids: z.array(z.string()).min(1).max(5000), action: z.enum(["resend", "status", "deactivate", "activate", "expiry", "revoke", "group", "house"]), value: z.string().nullable().optional() }));
  const cands = (await prisma.user.findMany({ where: { id: { in: ids }, role: "CANDIDATE" }, select: { id: true, status: true } }));
  const cids = cands.map((c) => c.id);
  let done = 0;
  switch (action) {
    case "resend": {
      let skipped = 0;
      for (const c of cands) {
        if (c.status !== "INVITED") { skipped++; continue; }
        await sendActivation(c.id, actor.id); done++;
      }
      return { done, skipped };
    }
    case "status":
      assertPermission(actor, "candidates.status");
      if (!value) throw badRequest("Pick a status");
      await setOnboardingStatus(cids, value as never, actor.id); done = cids.length; break;
    case "deactivate": await setAccountActive(cids, false, actor.id); done = cids.length; break;
    case "activate": await setAccountActive(cids, true, actor.id); done = cids.length; break;
    case "expiry": await setAccountExpiry(cids, value ? new Date(value) : null, actor.id); done = cids.length; break;
    case "revoke": for (const id of cids) { await revokeAllSessions(id); await audit(actor.id, "session.revoke", "User", id, undefined, id); } done = cids.length; break;
    case "group":
      assertPermission(actor, "groups.manage");
      await prisma.candidateGroupMember.createMany({ data: cids.map((userId) => ({ groupId: value!, userId })), skipDuplicates: true }); done = cids.length;
      await audit(actor.id, "group.add_members", "CandidateGroup", value, { count: cids.length }); break;
    case "house":
      for (const id of cids) {
        const houseId = value === "auto" ? await pickBalancedHouse() : value;
        await prisma.candidateProfile.update({ where: { userId: id }, data: { houseId } });
        await audit(actor.id, "candidate.house", "User", id, { houseId }, id);
      }
      done = cids.length; break;
  }
  return { done };
}, { perm: ["candidates.manage"] });
