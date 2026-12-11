import { z } from "zod";
import { prisma } from "@/lib/db";
import { route, body } from "@/lib/api";

export const POST = route(async ({ req }) => {
  const { emails } = await body(req, z.object({ emails: z.array(z.string()).max(5000) }));
  const list = emails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  const users = await prisma.user.findMany({ where: { email: { in: list }, role: "CANDIDATE" }, select: { id: true, email: true } });
  const found = new Set(users.map((u) => u.email));
  return { ids: users.map((u) => u.id), missing: list.filter((e) => !found.has(e)) };
}, { perm: ["activities.manage", "communications.send"] });
