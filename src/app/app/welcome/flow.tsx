"use client";
import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { Coins, Sparkles, Trophy, Zap } from "lucide-react";
import { api } from "@/lib/client";
import { Button, Field, Input } from "@/components/ui";
import { AVATAR_EMOJI, HexAvatar } from "@/components/hex";
import { useToast } from "@/components/client";
import { cn } from "@/lib/utils";

const COLORS = ["#7c3aed", "#06b6d4", "#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#9333ea", "#db2777"];
type House = { name: string; color: string; motto: string | null; members: number } | null;

export function WelcomeFlow({ firstName, suggestedName, house, batch, welcomeXp, welcomeCoins }: { firstName: string; suggestedName: string; house: House; batch: string | null; welcomeXp: number; welcomeCoins: number }) {
  const reduce = useReducedMotion();
  const toast = useToast();
  const [step, setStep] = React.useState(0);
  const [emoji, setEmoji] = React.useState(AVATAR_EMOJI[0]);
  const [color, setColor] = React.useState(COLORS[0]);
  const [name, setName] = React.useState(suggestedName.replace(/\s+/g, ""));
  const [busy, setBusy] = React.useState(false);
  const total = 7;

  async function finish() {
    setBusy(true);
    try {
      await api("POST", "/api/me/welcome", { displayName: name, avatar: { emoji, color } });
      if (!reduce) confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ["#7c3aed", "#22d3ee", "#ffffff"] });
      setStep(total);
      setTimeout(() => (window.location.href = "/app"), reduce ? 400 : 2200);
    } catch (e) {
      toast((e as Error).message, "err");
      setBusy(false);
    }
  }

  const screens: React.ReactNode[] = [
    <div key="0" className="text-center">
      <p className="text-cyan-300 font-medium">Access granted</p>
      <h1 className="mt-3 text-5xl md:text-7xl font-bold leading-none">Welcome to<br />HexaVerse</h1>
      <p className="mt-6 text-xl text-white/80">{firstName}, your journey begins before Day One.</p>
    </div>,
    <div key="1" className="max-w-lg">
      <h2 className="text-3xl md:text-4xl font-bold">This is where Segue comes alive</h2>
      <ul className="mt-6 space-y-4 text-white/85 text-lg">
        <li>Play live quizzes and arena games with your batch.</li>
        <li>Build things in hackathons, designathons and code sprints.</li>
        <li>Meet your future colleagues before your first day.</li>
      </ul>
      <p className="mt-6 text-sm text-white/60">Everything here is optional. Nothing you do or skip changes your offer or joining date.</p>
    </div>,
    <div key="2" className="w-full max-w-lg">
      <h2 className="text-3xl font-bold">Pick your avatar</h2>
      <div className="mt-6 flex justify-center"><HexAvatar avatar={{ emoji, color }} name={name || firstName} size={112} /></div>
      <div className="mt-6 grid grid-cols-8 gap-2" role="radiogroup" aria-label="Avatar">
        {AVATAR_EMOJI.map((e) => <button key={e} role="radio" aria-checked={emoji === e} onClick={() => setEmoji(e)} className={cn("hex grid aspect-square place-items-center text-2xl bg-white/10 hover:bg-white/20", emoji === e && "bg-white/30 ring-2 ring-cyan-300")}>{e}</button>)}
      </div>
      <div className="mt-4 flex justify-center gap-2" role="radiogroup" aria-label="Colour">
        {COLORS.map((c) => <button key={c} role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cn("h-8 w-8 rounded-full border-2", color === c ? "border-white" : "border-transparent")} style={{ background: c }} />)}
      </div>
    </div>,
    <div key="3" className="w-full max-w-md">
      <h2 className="text-3xl font-bold">What should we call you?</h2>
      <p className="mt-2 text-white/70">Your display name shows on leaderboards and in the community. Your email and phone number are never shown to other candidates.</p>
      <Field label="Display name" className="mt-6 text-left" hint="3–20 letters, numbers, dots or dashes"><Input value={name} onChange={(e) => setName(e.target.value.replace(/[^\w.-]/g, "").slice(0, 20))} className="h-12 text-lg bg-white/10 border-white/20 text-white" /></Field>
    </div>,
    <div key="4" className="text-center">
      <p className="text-white/70">You've been placed in</p>
      {house ? (
        <>
          <motion.div initial={reduce ? false : { scale: 0.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 120, damping: 12 }}
            className="hex mx-auto mt-6 grid h-40 w-40 place-items-center font-display text-5xl font-bold" style={{ background: `linear-gradient(135deg, ${house.color}, ${house.color}88)` }}>{house.name[0]}</motion.div>
          <h2 className="mt-6 text-5xl font-bold" style={{ color: house.color }}>House {house.name}</h2>
          {house.motto && <p className="mt-2 text-lg text-white/80">{house.motto}</p>}
          <p className="mt-4 text-sm text-white/60">{house.members} candidates{batch ? ` across batches, including ${batch}` : ""}. Every point you earn lifts your house.</p>
        </>
      ) : <h2 className="mt-4 text-4xl font-bold">Your house is being assigned</h2>}
    </div>,
    <div key="5" className="w-full max-w-2xl">
      <h2 className="text-3xl font-bold text-center">How progress works</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Zap, t: "XP", d: "Earned by taking part. XP raises your level from Rookie to HexaImmortal." },
          { icon: Coins, t: "HexaCoins", d: "Spend them in the Rewards Vault on themes, collectibles and approved goodies. No cash value." },
          { icon: Trophy, t: "Achievements", d: "Badges for milestones — first quiz win, ten games played, helping in the community." },
        ].map((c) => (
          <div key={c.t} className="rounded-2xl bg-white/10 p-5 text-left"><c.icon className="h-6 w-6 text-cyan-300" /><p className="mt-3 font-display text-xl font-semibold">{c.t}</p><p className="mt-1 text-sm text-white/75">{c.d}</p></div>
        ))}
      </div>
    </div>,
    <div key="6" className="text-center max-w-md">
      <Sparkles className="mx-auto h-10 w-10 text-cyan-300" />
      <h2 className="mt-4 text-3xl font-bold">Your first mission</h2>
      <p className="mt-3 text-lg text-white/80">Accept your invitation into HexaVerse and claim your welcome badge.</p>
      <p className="mt-4 font-display text-2xl text-cyan-300">+{welcomeXp} XP · +{welcomeCoins} HexaCoins</p>
      <Button size="lg" variant="cyan" className="mt-8 w-full" disabled={busy || name.length < 3} onClick={finish}>Accept mission</Button>
      {name.length < 3 && <p className="mt-2 text-sm text-rose-300">Go back and choose a display name first.</p>}
    </div>,
    <div key="7" className="text-center">
      <motion.div initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className="hex mx-auto grid h-36 w-36 place-items-center bg-gradient-to-br from-brand-500 to-cyan-400"><Trophy className="h-16 w-16 text-white" /></motion.div>
      <h2 className="mt-6 text-4xl font-bold">First Mission complete</h2>
      <p className="mt-2 text-white/80">Entering HexaVerse…</p>
    </div>,
  ];

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-gradient-to-br from-navy-950 via-[#1a0f4a] to-navy-900 text-white">
      <div className="aurora" />
      <div className="flex min-h-full flex-col">
        <div className="flex items-center justify-between p-5">
          <div className="flex gap-1.5" aria-label={`Step ${Math.min(step + 1, total)} of ${total}`}>
            {Array.from({ length: total }, (_, i) => <span key={i} className={cn("h-1.5 w-6 rounded-full", i <= step ? "bg-cyan-300" : "bg-white/20")} />)}
          </div>
          {step < 6 && <button className="text-sm text-white/70 hover:text-white" onClick={() => setStep(Math.min(step < 3 ? 3 : 6, 6))}>Skip intro</button>}
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-6">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -24 }} transition={{ duration: 0.35 }} className="flex w-full justify-center">
              {screens[step]}
            </motion.div>
          </AnimatePresence>
        </div>
        {step < 6 && (
          <div className="flex justify-between gap-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <Button variant="ghost" className="text-white hover:bg-white/10" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
            <Button variant="cyan" size="lg" disabled={step === 3 && name.length < 3} onClick={() => setStep(step + 1)}>{step === 0 ? "Begin" : "Continue"}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
