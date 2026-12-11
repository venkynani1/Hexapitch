import nodemailer, { type Transporter } from "nodemailer";
import { prisma } from "./db";
import { env } from "./env";

export const DEFAULT_TEMPLATES = [
  {
    key: "activation", name: "Account activation", category: "SYSTEM",
    subject: "Welcome to HexaVerse, {{name}} — activate your account",
    body: "Hi {{name}},\n\nYou have been selected for Segue at Hexaware, and your pre-onboarding journey starts now.\n\nHexaVerse is your space to play, learn and meet your future colleagues before Day One.\n\nActivate your account and set your password here (link valid for {{hours}} hours):\n{{link}}\n\nSee you inside,\nThe Segue Engagement Team",
  },
  {
    key: "password_reset", name: "Password reset", category: "SYSTEM",
    subject: "Reset your HexaVerse password",
    body: "Hi {{name}},\n\nA password reset was requested for your HexaVerse account. Use this link within {{hours}} hours:\n{{link}}\n\nIf you didn't request this, you can ignore this email.",
  },
  {
    key: "event_invite", name: "Event invitation", category: "RECREATIONAL",
    subject: "You're invited: {{title}}",
    body: "Hi {{name}},\n\n{{title}} is coming up on {{date}}.\n\n{{summary}}\n\nJoin us: {{link}}",
  },
  {
    key: "event_reminder", name: "Activity reminder", category: "RECREATIONAL",
    subject: "Reminder: {{title}} starts {{when}}",
    body: "Hi {{name}},\n\nA quick reminder that {{title}} starts {{when}}.\n\nOpen it here: {{link}}",
  },
  {
    key: "announcement", name: "General announcement", category: "RECREATIONAL",
    subject: "{{title}}",
    body: "Hi {{name}},\n\n{{body}}\n\n— HexaVerse",
  },
  {
    key: "official", name: "Official onboarding communication", category: "OFFICIAL",
    subject: "[Official] {{title}}",
    body: "Dear {{name}},\n\n{{body}}\n\nRegards,\nHexaware Segue Onboarding Team",
  },
  {
    key: "congrats", name: "Congratulations", category: "RECREATIONAL",
    subject: "Congratulations, {{name}}! 🎉",
    body: "Hi {{name}},\n\n{{body}}\n\nKeep going — see what's next in HexaVerse: {{link}}",
  },
  {
    key: "weekly_summary", name: "Weekly engagement summary", category: "RECREATIONAL",
    subject: "Your HexaVerse week: {{xp}} XP earned",
    body: "Hi {{name}},\n\nThis week you earned {{xp}} XP and joined {{activities}} activities. Coming up next: {{next}}.\n\n{{link}}",
  },
];

export function renderTemplate(text: string, vars: Record<string, string | number | undefined>) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => String(vars[k] ?? ""));
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function toHtml(body: string, category: string) {
  const official = category === "OFFICIAL";
  const html = escapeHtml(body)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#7c3aed">$1</a>')
    .replace(/\n/g, "<br/>");
  return `<!doctype html><html><body style="margin:0;background:#f4f2fb;font-family:Segoe UI,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:${official ? "#0d1330" : "linear-gradient(135deg,#0d1330,#5521b0)"};background-color:#0d1330;padding:20px 28px;color:#fff;font-size:20px;font-weight:700">
HexaVerse <span style="color:#22d3ee;font-weight:400;font-size:14px">${official ? "Official communication" : "Segue Edition"}</span></td></tr>
<tr><td style="padding:28px;color:#1b1b2f;font-size:15px;line-height:1.6">${html}</td></tr>
<tr><td style="padding:16px 28px;color:#888;font-size:12px;border-top:1px solid #eee">You are receiving this because you are a Hexaware Segue candidate. ${official ? "" : "Manage non-essential notifications from your HexaVerse profile."}</td></tr>
</table></td></tr></table></body></html>`;
}

let transporter: Transporter | null = null;
function getTransport() {
  if (!env.smtpHost) return null;
  transporter ??= nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  });
  return transporter;
}

export async function getTemplate(key: string) {
  const t = await prisma.emailTemplate.findUnique({ where: { key } });
  return t ?? DEFAULT_TEMPLATES.find((d) => d.key === key)!;
}

export type SendArgs = {
  to: string;
  userId?: string;
  templateKey?: string;
  subject?: string;
  body?: string;
  vars?: Record<string, string | number | undefined>;
  category?: string;
  announcementId?: string;
};

/**
 * Sends (or, without SMTP, stores in the Outbox) an email and records delivery status.
 * Never throws for delivery failures — failures are logged as FAILED for retry.
 */
export async function sendEmail(a: SendArgs) {
  let subject = a.subject ?? "";
  let body = a.body ?? "";
  let category = a.category ?? "SYSTEM";
  if (a.templateKey) {
    const t = await getTemplate(a.templateKey);
    subject = renderTemplate(a.subject ?? t.subject, a.vars ?? {});
    body = renderTemplate(a.body ?? t.body, a.vars ?? {});
    category = a.category ?? t.category;
  } else if (a.vars) {
    subject = renderTemplate(subject, a.vars);
    body = renderTemplate(body, a.vars);
  }
  const log = await prisma.emailLog.create({
    data: { to: a.to, userId: a.userId, subject, body, templateKey: a.templateKey, category, announcementId: a.announcementId, status: "QUEUED" },
  });
  const t = getTransport();
  if (!t) {
    await prisma.emailLog.update({ where: { id: log.id }, data: { status: "OUTBOX", sentAt: new Date(), attempts: 1 } });
    return { id: log.id, status: "OUTBOX" as const };
  }
  try {
    await t.sendMail({ from: env.smtpFrom, to: a.to, subject, text: body, html: toHtml(body, category) });
    await prisma.emailLog.update({ where: { id: log.id }, data: { status: "SENT", sentAt: new Date(), attempts: 1 } });
    return { id: log.id, status: "SENT" as const };
  } catch (e) {
    await prisma.emailLog.update({ where: { id: log.id }, data: { status: "FAILED", error: String((e as Error).message).slice(0, 500), attempts: 1 } });
    return { id: log.id, status: "FAILED" as const };
  }
}

export async function retryEmail(id: string) {
  const log = await prisma.emailLog.findUniqueOrThrow({ where: { id } });
  const t = getTransport();
  if (!t) {
    await prisma.emailLog.update({ where: { id }, data: { status: "OUTBOX", sentAt: new Date(), attempts: { increment: 1 }, error: null } });
    return;
  }
  try {
    await t.sendMail({ from: env.smtpFrom, to: log.to, subject: log.subject, text: log.body, html: toHtml(log.body, log.category) });
    await prisma.emailLog.update({ where: { id }, data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, error: null } });
  } catch (e) {
    await prisma.emailLog.update({ where: { id }, data: { status: "FAILED", attempts: { increment: 1 }, error: String((e as Error).message).slice(0, 500) } });
  }
}
