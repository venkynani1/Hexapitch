import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { candidatePage } from "@/lib/page-auth";
import { Logo } from "@/components/brand";
import { fmtDate } from "@/lib/utils";
import { PrintButton } from "./print";

export default async function Certificate({ params }: { params: Promise<{ code: string }> }) {
  const actor = await candidatePage();
  const c = await prisma.certificate.findUnique({ where: { code: (await params).code }, include: { user: true } });
  if (!c || c.userId !== actor.id) notFound();
  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden"><PrintButton /></div>
      <div className="mx-auto max-w-3xl aspect-[1.414] rounded-2xl border-4 border-double border-brand-500 bg-white text-navy-900 p-8 md:p-14 flex flex-col items-center justify-center text-center print:border-brand-500">
        <Logo id="lg-cert" />
        <p className="mt-6 text-sm uppercase tracking-widest text-brand-600">Certificate of {c.kind === "WINNER" ? "achievement" : "participation"}</p>
        <p className="mt-4 text-slate-500">Presented to</p>
        <p className="font-display text-3xl md:text-5xl font-bold mt-1">{c.user.name}</p>
        <p className="mt-4 text-slate-600 max-w-md">for {c.kind === "WINNER" ? "a top finish in" : "taking part in"} <strong>{c.title}</strong>, a HexaVerse pre-onboarding activity for Hexaware Segue candidates.</p>
        <p className="mt-8 text-sm text-slate-500">{fmtDate(c.issuedAt, false)} · Certificate ID {c.code}</p>
        <p className="mt-2 text-[11px] text-slate-400">Recognises participation in an optional engagement activity; not a formal technical certification.</p>
      </div>
    </div>
  );
}
