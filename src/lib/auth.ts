import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import type { Role, User } from "@prisma/client";
import { prisma } from "./db";
import { env } from "./env";
import { randomToken, sha256 } from "./crypto";
import { forbidden, unauthorized } from "./errors";
import { DEFAULT_ROLE_PERMISSIONS, type Permission } from "./permissions";
import { logEngagement } from "./engagement";

export const SESSION_COOKIE = "hv_session";

export type Actor = {
  id: string;
  email: string;
  name: string;
  role: Role;
  permissions: Set<Permission>;
  mustResetPassword: boolean;
};

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) return "Use both upper- and lower-case letters.";
  if (!/[0-9]/.test(pw)) return "Include at least one number.";
  return null;
}

export async function resolvePermissions(userId: string, role: Role): Promise<Set<Permission>> {
  if (role === "SUPER_ADMIN") return new Set(DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN);
  const [rolePerms, overrides] = await Promise.all([
    prisma.rolePermission.findMany({ where: { role } }),
    prisma.userPermission.findMany({ where: { userId } }),
  ]);
  const set = new Set<Permission>(
    rolePerms.length ? (rolePerms.map((r) => r.permission) as Permission[]) : DEFAULT_ROLE_PERMISSIONS[role],
  );
  for (const o of overrides) {
    if (o.granted) set.add(o.permission as Permission);
    else set.delete(o.permission as Permission);
  }
  return set;
}

export async function toActor(user: Pick<User, "id" | "email" | "name" | "role" | "mustResetPassword">): Promise<Actor> {
  return { ...user, permissions: await resolvePermissions(user.id, user.role) };
}

export async function createSession(userId: string) {
  const token = randomToken();
  const h = await headers();
  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      userAgent: h.get("user-agent")?.slice(0, 250),
      ip: (h.get("x-forwarded-for") || "").split(",")[0].trim() || null,
      expiresAt: new Date(Date.now() + env.sessionDays * 86400_000),
    },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax",
    path: "/",
    maxAge: env.sessionDays * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.updateMany({ where: { tokenHash: sha256(token) }, data: { revokedAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}

export async function revokeAllSessions(userId: string) {
  await prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** Returns the signed-in user (validated against DB) or null. */
export async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  const u = session.user;
  if (u.status !== "ACTIVE") return null;
  if (u.accountExpiresAt && u.accountExpiresAt < new Date()) return null;
  // Throttled activity tracking (every 5 minutes at most)
  if (!u.lastActiveAt || Date.now() - u.lastActiveAt.getTime() > 5 * 60_000) {
    await prisma.user.update({ where: { id: u.id }, data: { lastActiveAt: new Date() } });
    if (u.role === "CANDIDATE") await logEngagement(u.id, "ACTIVE", undefined, true);
  }
  return u;
}

export async function getActor(): Promise<Actor | null> {
  const u = await getCurrentUser();
  return u ? toActor(u) : null;
}

export async function requireActor(): Promise<Actor> {
  const a = await getActor();
  if (!a) throw unauthorized();
  return a;
}

export function assertPermission(actor: Actor, ...perms: Permission[]) {
  if (!perms.some((p) => actor.permissions.has(p))) throw forbidden();
}

export function assertRole(actor: Actor, ...roles: Role[]) {
  if (!roles.includes(actor.role)) throw forbidden();
}

export const can = (actor: Actor | null, p: Permission) => !!actor && actor.permissions.has(p);
