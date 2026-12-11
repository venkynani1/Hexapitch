import ExcelJS from "exceljs";
import { Prisma, type OnboardingStatus } from "@prisma/client";
import { prisma, type Tx } from "../db";
import { env } from "../env";
import { generateTempPassword, randomToken, sha256 } from "../crypto";
import { badRequest, notFound } from "../errors";
import { isEmail } from "../utils";
import { audit } from "../audit";
import { sendEmail } from "../email";
import { getConfig } from "../config";
import { hashPassword, revokeAllSessions } from "../auth";

// ───────────── Import field definitions ─────────────
export const IMPORT_FIELDS = [
  { key: "name", label: "Candidate name", required: true, aliases: ["name", "candidate name", "full name", "candidate"] },
  { key: "email", label: "Email address", required: true, aliases: ["email", "email address", "e-mail", "mail", "email id"] },
  { key: "candidateCode", label: "Candidate ID", aliases: ["candidate id", "id", "candidate code", "segue id", "reg no", "registration number"] },
  { key: "college", label: "College name", aliases: ["college", "college name", "institution", "university"] },
  { key: "graduationYear", label: "Graduation year", aliases: ["graduation year", "year of passing", "yop", "passout year", "batch year"] },
  { key: "batch", label: "Segue batch", aliases: ["segue batch", "batch", "cohort"] },
  { key: "track", label: "Competency / technology track", aliases: ["track", "competency", "technology", "technology track", "stream", "skill"] },
  { key: "location", label: "Location", aliases: ["location", "city", "base location"] },
  { key: "offerCategory", label: "Offer category", aliases: ["offer category", "offer", "category", "role"] },
  { key: "expectedOnboardingDate", label: "Expected onboarding date (confirmed)", aliases: ["expected onboarding date", "onboarding date", "doj", "date of joining", "joining date"] },
  { key: "tags", label: "Custom tags (comma separated)", aliases: ["tags", "custom tags", "labels"] },
] as const;

export type FieldKey = (typeof IMPORT_FIELDS)[number]["key"];
export type Mapping = Partial<Record<FieldKey, string>>; // field -> source header

export type ImportRow = {
  index: number;
  data: Partial<Record<FieldKey, string>>;
  errors: string[];
  action: "create" | "update" | "skip";
  existingUserId?: string;
};

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("hyperlink" in v) return String((v as { text?: string }).text ?? v.hyperlink);
  }
  return String(v).trim();
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); rows.push(row); row = []; cur = "";
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export async function parseSpreadsheet(buf: Buffer, fileName: string): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  let matrix: string[][];
  if (/\.csv$/i.test(fileName)) {
    matrix = parseCsv(buf.toString("utf8").replace(/^﻿/, ""));
  } else if (/\.xlsx$/i.test(fileName)) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.worksheets.find((w) => w.name !== "Instructions") ?? wb.worksheets[0];
    if (!ws) throw badRequest("The workbook has no sheets");
    matrix = [];
    ws.eachRow({ includeEmpty: false }, (r) => {
      const vals: string[] = [];
      for (let c = 1; c <= ws.columnCount; c++) vals.push(cellText(r.getCell(c).value).trim());
      if (vals.some((v) => v)) matrix.push(vals);
    });
  } else throw badRequest("Upload an .xlsx or .csv file");
  if (matrix.length < 2) throw badRequest("The file needs a header row and at least one candidate row");
  if (matrix.length > 5001) throw badRequest("Please upload at most 5,000 candidates per file");
  const headers = matrix[0].map((h, i) => h.trim() || `Column ${i + 1}`);
  const rows = matrix.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
  return { headers, rows };
}

export function suggestMapping(headers: string[]): Mapping {
  const m: Mapping = {};
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  for (const f of IMPORT_FIELDS) {
    const hit = headers.find((h) => (f.aliases as readonly string[]).map(norm).includes(norm(h)));
    if (hit) m[f.key] = hit;
  }
  return m;
}

function normaliseDate(v: string): string | null {
  if (!v) return null;
  const d = /^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(v) ? (() => { const [dd, mm, yy] = v.split(/[/-]/).map(Number); return new Date(Date.UTC(yy, mm - 1, dd)); })() : new Date(v);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Applies mapping + edits and validates every row (format, duplicates within file, existing accounts). */
export async function validateRows(raw: Record<string, string>[], mapping: Mapping, edits: Record<number, Partial<Record<FieldKey, string>>> = {}): Promise<ImportRow[]> {
  if (!mapping.name || !mapping.email) throw badRequest("Map both Candidate name and Email address columns");
  const rows: ImportRow[] = raw.map((r, index) => {
    const data: Partial<Record<FieldKey, string>> = {};
    for (const f of IMPORT_FIELDS) {
      const src = mapping[f.key];
      if (src) data[f.key] = (r[src] ?? "").trim();
    }
    Object.assign(data, edits[index] ?? {});
    if (data.email) data.email = data.email.toLowerCase().trim();
    return { index, data, errors: [], action: "create" as const };
  });
  const emails = rows.map((r) => r.data.email).filter(Boolean) as string[];
  const existing = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true, email: true, role: true } });
  const exMap = new Map(existing.map((e) => [e.email, e]));
  const codes = rows.map((r) => r.data.candidateCode).filter(Boolean) as string[];
  const codeOwners = await prisma.candidateProfile.findMany({ where: { candidateCode: { in: codes } }, select: { candidateCode: true, user: { select: { email: true } } } });
  const codeMap = new Map(codeOwners.map((c) => [c.candidateCode!, c.user.email]));
  const seenEmail = new Map<string, number>();
  const seenCode = new Map<string, number>();
  for (const row of rows) {
    const d = row.data;
    if (!d.name) row.errors.push("Name is missing");
    if (!d.email) row.errors.push("Email is missing");
    else if (!isEmail(d.email)) row.errors.push("Email is not valid");
    else if (seenEmail.has(d.email)) row.errors.push(`Duplicate of row ${seenEmail.get(d.email)! + 2} in this file`);
    else seenEmail.set(d.email, row.index);
    if (d.candidateCode) {
      if (seenCode.has(d.candidateCode)) row.errors.push(`Candidate ID repeats row ${seenCode.get(d.candidateCode)! + 2}`);
      else seenCode.set(d.candidateCode, row.index);
      const owner = codeMap.get(d.candidateCode);
      if (owner && owner !== d.email) row.errors.push(`Candidate ID already belongs to ${owner}`);
    }
    if (d.graduationYear && !/^(19|20)\d{2}$/.test(d.graduationYear)) row.errors.push("Graduation year should be a 4-digit year");
    if (d.expectedOnboardingDate) {
      const nd = normaliseDate(d.expectedOnboardingDate);
      if (!nd) row.errors.push("Onboarding date is not a valid date");
      else d.expectedOnboardingDate = nd;
    }
    const ex = d.email ? exMap.get(d.email) : undefined;
    if (ex) {
      if (ex.role !== "CANDIDATE") row.errors.push("This email belongs to an admin account");
      else { row.action = "update"; row.existingUserId = ex.id; }
    }
    if (row.errors.length) row.action = "skip";
  }
  return rows;
}

async function upsertRef(tx: Tx, kind: "college" | "batch" | "track", name?: string) {
  if (!name) return undefined;
  const n = name.trim();
  if (kind === "college") return (await tx.college.upsert({ where: { name: n }, create: { name: n }, update: {} })).id;
  if (kind === "batch") return (await tx.batch.upsert({ where: { name: n }, create: { name: n }, update: {} })).id;
  return (await tx.track.upsert({ where: { name: n }, create: { name: n }, update: {} })).id;
}

export async function pickBalancedHouse(tx: Tx = prisma) {
  const houses = await tx.house.findMany({ where: { active: true }, include: { _count: { select: { members: true } } } });
  if (!houses.length) return null;
  const min = Math.min(...houses.map((h) => h._count.members));
  const candidates = houses.filter((h) => h._count.members === min);
  return candidates[Math.floor(Math.random() * candidates.length)].id;
}

export async function commitImport(jobId: string, rows: ImportRow[], opts: { sendInvites: boolean; actorId: string }) {
  const job = await prisma.importJob.findUniqueOrThrow({ where: { id: jobId } });
  if (job.status === "COMPLETED") throw badRequest("This import was already completed");
  const houseCfg = await getConfig("houses");
  const outcome: { row: number; email?: string; name?: string; result: string; detail?: string }[] = [];
  const toInvite: string[] = [];
  let created = 0, updated = 0, failed = 0;
  for (const r of rows) {
    if (r.action === "skip") {
      failed++;
      outcome.push({ row: r.index + 2, email: r.data.email, name: r.data.name, result: "FAILED", detail: r.errors.join("; ") });
      continue;
    }
    const d = r.data;
    try {
      await prisma.$transaction(async (tx) => {
        const [collegeId, batchId, trackId] = await Promise.all([upsertRef(tx, "college", d.college), upsertRef(tx, "batch", d.batch), upsertRef(tx, "track", d.track)]);
        const profileData = {
          candidateCode: d.candidateCode || undefined,
          collegeId, batchId, trackId,
          graduationYear: d.graduationYear ? Number(d.graduationYear) : undefined,
          location: d.location || undefined,
          offerCategory: d.offerCategory || undefined,
          expectedOnboardingDate: d.expectedOnboardingDate ? new Date(d.expectedOnboardingDate) : undefined,
          onboardingDateConfirmed: d.expectedOnboardingDate ? true : undefined,
          tags: d.tags ? d.tags.split(/[,;]/).map((t) => t.trim()).filter(Boolean) : undefined,
        };
        if (r.action === "update" && r.existingUserId) {
          await tx.user.update({ where: { id: r.existingUserId }, data: { name: d.name } });
          await tx.candidateProfile.update({ where: { userId: r.existingUserId }, data: profileData });
          await audit(opts.actorId, "candidate.import.update", "User", r.existingUserId, { jobId }, r.existingUserId, tx);
          updated++;
          outcome.push({ row: r.index + 2, email: d.email, name: d.name, result: "UPDATED" });
        } else {
          const houseId = houseCfg.autoAssign ? await pickBalancedHouse(tx) : null;
          const user = await tx.user.create({
            data: { email: d.email!, name: d.name!, role: "CANDIDATE", status: "INVITED", profile: { create: { ...profileData, houseId, tags: profileData.tags ?? [] } } },
          });
          await audit(opts.actorId, "candidate.import.create", "User", user.id, { jobId }, user.id, tx);
          created++;
          toInvite.push(user.id);
          outcome.push({ row: r.index + 2, email: d.email, name: d.name, result: "CREATED" });
        }
      });
    } catch (e) {
      failed++;
      const msg = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" ? "Duplicate email or candidate ID" : (e as Error).message;
      outcome.push({ row: r.index + 2, email: d.email, name: d.name, result: "FAILED", detail: msg });
    }
  }
  if (opts.sendInvites) {
    for (const id of toInvite) {
      const res = await sendActivation(id, opts.actorId);
      const o = outcome.find((x) => x.email === res.email);
      if (o) o.detail = `Invitation ${res.status.toLowerCase()}`;
    }
  }
  await prisma.importJob.update({
    where: { id: jobId },
    data: { status: "COMPLETED", createdRows: created, updatedRows: updated, failedRows: failed, totalRows: rows.length, completedAt: new Date(), sendInvites: opts.sendInvites, report: { outcome } as unknown as Prisma.InputJsonValue },
  });
  await audit(opts.actorId, "import.commit", "ImportJob", jobId, { created, updated, failed });
  return { created, updated, failed, outcome };
}

export async function buildTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "HexaVerse";
  const ws = wb.addWorksheet("Candidates");
  ws.columns = IMPORT_FIELDS.map((f) => ({ header: f.label, key: f.key, width: Math.max(18, f.label.length + 4) }));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5521B0" } };
  ws.addRow({ name: "Asha Example", email: "asha.example@example.com", candidateCode: "SEG-0001", college: "Example Institute of Technology", graduationYear: "2026", batch: "Segue Batch 1", track: "Java Full Stack", location: "Chennai", offerCategory: "GET", expectedOnboardingDate: "", tags: "dean-list, coding-club" });
  const info = wb.addWorksheet("Instructions");
  info.addRow(["HexaVerse candidate import template"]).font = { bold: true, size: 14 };
  info.addRow(["Mandatory columns: Candidate name, Email address. All other columns are optional."]);
  info.addRow(["Only fill 'Expected onboarding date' if the date is officially confirmed (format YYYY-MM-DD or DD/MM/YYYY)."]);
  info.addRow(["Re-uploading an existing email updates that candidate instead of creating a duplicate."]);
  info.addRow(["Delete the example row before uploading. Do not change the header row; you can map columns during upload."]);
  info.getColumn(1).width = 110;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function reportWorkbook(jobId: string): Promise<Buffer> {
  const job = await prisma.importJob.findUniqueOrThrow({ where: { id: jobId } });
  const outcome = ((job.report as { outcome?: unknown[] } | null)?.outcome ?? []) as { row: number; email?: string; name?: string; result: string; detail?: string }[];
  const wb = new ExcelJS.Workbook();
  for (const [sheet, filter] of [["Successful", (o: { result: string }) => o.result !== "FAILED"], ["Failed", (o: { result: string }) => o.result === "FAILED"]] as const) {
    const ws = wb.addWorksheet(sheet);
    ws.columns = [{ header: "Row", key: "row", width: 8 }, { header: "Name", key: "name", width: 28 }, { header: "Email", key: "email", width: 34 }, { header: "Result", key: "result", width: 12 }, { header: "Detail", key: "detail", width: 60 }];
    ws.getRow(1).font = { bold: true };
    outcome.filter(filter).forEach((o) => ws.addRow(o));
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ───────────── Invitations & activation ─────────────

export async function sendActivation(userId: string, actorId?: string, kind: "ACTIVATION" | "RESET" = "ACTIVATION") {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.status === "DISABLED") throw badRequest("Account is deactivated");
  const authCfg = await getConfig("auth");
  if (kind === "ACTIVATION" && authCfg.allowTempPasswords && user.status === "INVITED") {
    // Temporary-password mode: password is emailed only to the candidate, never shown to admins, and must be changed at first login.
    const temp = generateTempPassword();
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(temp), mustResetPassword: true } });
    const res = await sendEmail({
      to: user.email, userId, category: "SYSTEM", templateKey: "activation",
      body: `Hi {{name}},\n\nYour HexaVerse account is ready.\n\nSign in at {{link}} with your email and this temporary password: ${temp}\n\nYou will be asked to choose a new password at first sign-in.`,
      vars: { name: user.name.split(" ")[0], link: `${env.appUrl}/login`, hours: env.inviteTtlHours },
    });
    await audit(actorId, "invite.send.temp_password", "User", userId, { status: res.status }, userId);
    return { email: user.email, status: res.status };
  }
  await prisma.invitation.updateMany({ where: { userId, usedAt: null, revokedAt: null, kind }, data: { revokedAt: new Date() } });
  const token = randomToken();
  await prisma.invitation.create({
    data: { userId, tokenHash: sha256(token), kind, expiresAt: new Date(Date.now() + env.inviteTtlHours * 3600_000), sentAt: new Date(), createdById: actorId },
  });
  const link = `${env.appUrl}/${kind === "RESET" ? "reset-password" : "activate"}?token=${token}`;
  const res = await sendEmail({ to: user.email, userId, templateKey: kind === "RESET" ? "password_reset" : "activation", vars: { name: user.name.split(" ")[0], link, hours: env.inviteTtlHours } });
  await audit(actorId, kind === "RESET" ? "password.reset.send" : "invite.send", "User", userId, { status: res.status }, userId);
  return { email: user.email, status: res.status, link: env.demoMode ? link : undefined };
}

export async function findInvitation(token: string) {
  const inv = await prisma.invitation.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!inv || inv.usedAt || inv.revokedAt || inv.expiresAt < new Date() || inv.user.status === "DISABLED") return null;
  return inv;
}

export async function completeActivation(token: string, password: string) {
  const inv = await findInvitation(token);
  if (!inv) throw badRequest("This link is invalid or has expired. Ask the Segue team to resend it.");
  const hash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const used = await tx.invitation.updateMany({ where: { id: inv.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!used.count) throw badRequest("This link was already used");
    await tx.user.update({ where: { id: inv.userId }, data: { passwordHash: hash, status: "ACTIVE", mustResetPassword: false, failedLogins: 0, lockedUntil: null } });
    if (inv.user.role === "CANDIDATE") {
      await tx.candidateProfile.updateMany({ where: { userId: inv.userId, onboardingStatus: "INVITED" }, data: { onboardingStatus: "ACCOUNT_ACTIVATED" } });
    }
  });
  await revokeAllSessions(inv.userId);
  await audit(inv.userId, inv.kind === "RESET" ? "password.reset" : "account.activate", "User", inv.userId, undefined, inv.userId);
  return inv.user;
}

// ───────────── Account administration ─────────────

export async function setOnboardingStatus(userIds: string[], status: OnboardingStatus, actorId: string, note?: string) {
  for (const id of userIds) {
    const p = await prisma.candidateProfile.findUnique({ where: { userId: id } });
    if (!p) continue;
    await prisma.candidateProfile.update({ where: { userId: id }, data: { onboardingStatus: status } });
    await audit(actorId, "candidate.status", "User", id, { from: p.onboardingStatus, to: status, note }, id);
  }
}

export async function setAccountActive(userIds: string[], active: boolean, actorId: string) {
  for (const id of userIds) {
    const u = await prisma.user.findUnique({ where: { id } });
    if (!u) continue;
    const status = active ? (u.passwordHash ? "ACTIVE" : "INVITED") : "DISABLED";
    await prisma.user.update({ where: { id }, data: { status } });
    if (!active) await revokeAllSessions(id);
    await audit(actorId, active ? "account.reactivate" : "account.deactivate", "User", id, undefined, id);
  }
}

export async function setAccountExpiry(userIds: string[], expiresAt: Date | null, actorId: string) {
  await prisma.user.updateMany({ where: { id: { in: userIds } }, data: { accountExpiresAt: expiresAt } });
  for (const id of userIds) await audit(actorId, "account.expiry", "User", id, { expiresAt }, id);
}

export async function exportCandidateData(userId: string) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: { include: { college: true, batch: true, track: true, house: true } },
      registrations: { include: { activity: { select: { title: true, type: true } } } },
      xpTransactions: true, coinTransactions: true, achievements: { include: { achievement: true } },
      redemptions: { include: { reward: { select: { name: true } } } }, submissions: true, feedback: true,
      threads: { where: { removedAt: null } }, posts: { where: { removedAt: null } }, gameResults: true, quizAttempts: true, certificates: true,
    },
  });
  if (!u) throw notFound();
  const { passwordHash: _ph, ...safe } = u;
  void _ph;
  return safe;
}

/** Anonymises a candidate. Ledger totals stay for aggregate integrity, personal data is removed. */
export async function deleteCandidateData(userId: string, actorId: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (u.role !== "CANDIDATE") throw badRequest("Only candidate accounts can be anonymised here");
  await prisma.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { userId } });
    await tx.invitation.deleteMany({ where: { userId } });
    await tx.thread.updateMany({ where: { authorId: userId }, data: { body: "[removed]", title: "[removed]", removedAt: new Date() } });
    await tx.post.updateMany({ where: { authorId: userId }, data: { body: "[removed]", removedAt: new Date() } });
    await tx.squadProfile.deleteMany({ where: { userId } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.emailLog.updateMany({ where: { userId }, data: { to: "[deleted]", body: "[deleted]" } });
    await tx.candidateProfile.update({ where: { userId }, data: { candidateCode: null, displayName: "Former candidate", bio: null, location: null, tags: [], showOnLeaderboard: false, avatar: Prisma.DbNull } });
    await tx.user.update({ where: { id: userId }, data: { email: `deleted+${userId}@hexaverse.invalid`, name: "Deleted candidate", passwordHash: null, status: "DISABLED" } });
  });
  await audit(actorId, "candidate.anonymise", "User", userId, undefined, userId);
}
