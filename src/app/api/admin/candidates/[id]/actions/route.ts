import { z } from "zod";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";
import { assertPermission, revokeAllSessions } from "@/lib/auth";
import { sendActivation, setAccountActive, deleteCandidateData, exportCandidateData } from "@/lib/services/candidates";
import { awardXp, moveCoins, awardAchievement } from "@/lib/services/gamification";
import { audit } from "@/lib/audit";
import { randomToken } from "@/lib/crypto";
import { forbidden } from "@/lib/errors";

export const GET = route<{ id: string }>(async ({ actor, params }) => {
  const data = await exportCandidateData(params.id);
  await audit(actor.id, "privacy.export_by_admin", "User", params.id, undefined, params.id);
  return new NextResponse(JSON.stringify(data, null, 2), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="candidate-${params.id}.json"` } });
}, { perm: ["candidates.manage"] });

export const POST = route<{ id: string }>(async ({ req, actor, params }) => {
  const i = await body(req, z.object({ action: z.enum(["resend", "reset_password", "revoke_sessions", "deactivate", "activate", "anonymise", "adjust", "award"]), xp: z.number().int().optional(), coins: z.number().int().optional(), reason: z.string().max(200).optional(), achievementId: z.string().optional() }));
  const id = params.id;
  switch (i.action) {
    case "resend": return sendActivation(id, actor.id);
    case "reset_password": return sendActivation(id, actor.id, "RESET");
    case "revoke_sessions": await revokeAllSessions(id); await audit(actor.id, "session.revoke", "User", id, undefined, id); return { ok: true };
    case "deactivate": await setAccountActive([id], false, actor.id); return { ok: true };
    case "activate": await setAccountActive([id], true, actor.id); return { ok: true };
    case "anonymise": if (actor.role !== "SUPER_ADMIN") throw forbidden(); await deleteCandidateData(id, actor.id); return { ok: true };
    case "adjust": {
      assertPermission(actor, "xp.adjust");
      const key = randomToken(8);
      await prisma.$transaction(async (tx) => {
        if (i.xp) await awardXp({ userId: id, amount: i.xp, reason: `Admin: ${i.reason}`, sourceType: "ADMIN", idempotencyKey: `xp:admin:${key}`, createdById: actor.id }, tx);
        if (i.coins) await moveCoins({ userId: id, amount: i.coins, reason: `Admin: ${i.reason}`, sourceType: "ADMIN", idempotencyKey: `coin:admin:${key}`, createdById: actor.id }, tx);
      });
      await audit(actor.id, "rewards.adjust", "User", id, { xp: i.xp, coins: i.coins, reason: i.reason }, id);
      return { ok: true };
    }
    case "award":
      assertPermission(actor, "xp.adjust");
      await awardAchievement(id, i.achievementId!, undefined, actor.id);
      await audit(actor.id, "achievement.award", "User", id, { achievementId: i.achievementId }, id);
      return { ok: true };
  }
}, { perm: ["candidates.manage", "xp.adjust"] });
