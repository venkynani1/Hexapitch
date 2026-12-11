import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { route } from "@/lib/api";
import { passportData } from "@/lib/passport";

const ascii = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7E]/g, "");

export const GET = route(async ({ actor }) => {
  const d = await passportData(actor.id);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]);
  let y = 780;
  const purple = rgb(0.486, 0.227, 0.929), navy = rgb(0.05, 0.075, 0.19), grey = rgb(0.4, 0.4, 0.5);
  page.drawRectangle({ x: 0, y: 742, width: 595, height: 100, color: navy });
  page.drawText("HexaVerse", { x: 40, y: 800, size: 24, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Digital Segue Passport", { x: 40, y: 775, size: 12, font, color: rgb(0.13, 0.83, 0.93) });
  y = 710;
  const line = (text: string, opts: { size?: number; b?: boolean; color?: ReturnType<typeof rgb>; indent?: number } = {}) => {
    if (y < 60) { page = pdf.addPage([595, 842]); y = 790; }
    page.drawText(ascii(text).slice(0, 95), { x: 40 + (opts.indent ?? 0), y, size: opts.size ?? 10.5, font: opts.b ? bold : font, color: opts.color ?? navy });
    y -= (opts.size ?? 10.5) + 7;
  };
  const p = d.profile;
  line(p.user.name, { size: 18, b: true });
  line(`${p.displayName ?? ""}  |  ${p.house ? `House ${p.house.name}` : ""}  |  Level ${d.level.index} ${d.level.name}  |  ${p.xp} XP`, { color: grey });
  line([p.batch?.name, p.track?.name, p.college?.name].filter(Boolean).join("  |  "), { color: grey });
  y -= 8;
  const section = (t: string) => { y -= 6; line(t, { size: 13, b: true, color: purple }); };
  section("Journey");
  d.milestones.forEach((m) => line(`${m.done ? "[x]" : "[ ]"} ${m.title}${m.done && m.at ? ` - ${m.at.toISOString().slice(0, 10)}` : ""}`, { indent: 8 }));
  section(`Activities & events (${d.activities.length})`);
  d.activities.slice(0, 25).forEach((a) => line(`${a.at.toISOString().slice(0, 10)}  ${a.title}${a.rank && a.rank <= 3 ? `  (rank #${a.rank})` : ""}`, { indent: 8 }));
  section(`Achievements (${d.achievements.length}) - participation badges`);
  d.achievements.forEach((a) => line(`${a.achievement.name} - ${a.achievement.description}`, { indent: 8 }));
  section("Games");
  d.games.forEach((g) => line(`${g.name}: ${g.plays} plays, best ${g.best}`, { indent: 8 }));
  section("Learning milestones");
  d.learning.forEach((l) => line(l.resource.title, { indent: 8 }));
  section("Project submissions");
  d.submissions.forEach((s) => line(`${s.activity.title}${s.finalScore != null ? ` - score ${s.finalScore}/100` : ""}`, { indent: 8 }));
  section("Certificates");
  d.certificates.forEach((c) => line(`${c.title} (${c.kind.toLowerCase()}) - ${c.code}`, { indent: 8 }));
  y -= 10;
  line("Badges and participation certificates recognise engagement in optional HexaVerse activities.", { size: 9, color: grey });
  line("They are not formally verified technical competencies and do not affect offers or onboarding.", { size: 9, color: grey });
  line(`Generated ${new Date().toISOString().slice(0, 10)}`, { size: 9, color: grey });
  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="segue-passport.pdf"` } });
}, { roles: ["CANDIDATE"] });
