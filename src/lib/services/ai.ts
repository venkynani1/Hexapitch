import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, notFound } from "../errors";
import { audit } from "../audit";
import type { Actor } from "../auth";
import { createQuestion } from "./quiz";

export const aiInput = z.object({
  kind: z.enum(["ACTIVITY_IDEAS", "QUIZ_QUESTIONS", "PUZZLE_CLUES", "MYSTERY_STORY", "HOST_SCRIPT", "INSTRUCTIONS", "SCORING", "RUBRIC", "PROMO", "FEEDBACK_QUESTIONS"]),
  audienceSize: z.coerce.number().int().min(1).max(5000).default(100),
  durationMinutes: z.coerce.number().int().min(5).max(1440).default(45),
  experience: z.string().max(100).default("Fresh graduates"),
  objective: z.string().max(300).default("Build connection and curiosity"),
  theme: z.string().max(100).default("Technology"),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  participation: z.enum(["INDIVIDUAL", "TEAM"]).default("TEAM"),
  count: z.coerce.number().int().min(1).max(15).default(5),
});
export type AiInput = z.infer<typeof aiInput>;

const SYSTEM = `You design engagement content for HexaVerse, a pre-onboarding platform for Hexaware "Segue" graduate candidates. Content must be inclusive, professional and fun. Never invent facts about Hexaware policies, salaries, joining dates or offers. Reply with JSON only, matching the requested schema exactly.`;

const SCHEMAS: Record<AiInput["kind"], string> = {
  ACTIVITY_IDEAS: `{"items":[{"title":string,"type":string,"summary":string,"howItWorks":string,"materials":string}]}`,
  QUIZ_QUESTIONS: `{"items":[{"prompt":string,"options":[string,string,string,string],"answerIndex":number,"explanation":string,"topic":string}]}`,
  PUZZLE_CLUES: `{"items":[{"clue":string,"answer":string,"hint":string}]}`,
  MYSTERY_STORY: `{"title":string,"premise":string,"acts":[{"title":string,"scene":string,"clue":string,"answer":string}],"finale":string}`,
  HOST_SCRIPT: `{"sections":[{"minute":string,"say":string,"do":string}]}`,
  INSTRUCTIONS: `{"title":string,"steps":[string],"rules":[string],"faq":[{"q":string,"a":string}]}`,
  SCORING: `{"rules":[{"action":string,"points":number}],"tiebreak":string,"notes":string}`,
  RUBRIC: `{"criteria":[{"key":string,"label":string,"max":number,"weight":number,"description":string}]}`,
  PROMO: `{"items":[{"headline":string,"body":string,"cta":string}]}`,
  FEEDBACK_QUESTIONS: `{"items":[{"question":string,"type":"RATING"|"TEXT"|"CHOICE","options":[string]}]}`,
};

/** Offline generator — lets the studio work with no API key. */
function offline(i: AiInput): unknown {
  const t = i.theme;
  const team = i.participation === "TEAM";
  const pool: Record<string, { prompt: string; options: string[]; answerIndex: number; explanation: string; topic: string }[]> = {
    default: [
      { prompt: "Which data structure works on a First-In-First-Out basis?", options: ["Stack", "Queue", "Tree", "Graph"], answerIndex: 1, explanation: "A queue removes items in the order they were added.", topic: "Data Structures" },
      { prompt: "What does HTTP status 404 mean?", options: ["Server error", "Unauthorised", "Not found", "Redirect"], answerIndex: 2, explanation: "404 means the requested resource could not be found.", topic: "Web" },
      { prompt: "Which SQL clause filters grouped rows?", options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"], answerIndex: 1, explanation: "HAVING filters after GROUP BY; WHERE filters before.", topic: "SQL" },
      { prompt: "In Git, which command creates a new branch and switches to it?", options: ["git branch -d", "git switch -c", "git merge", "git stash"], answerIndex: 1, explanation: "`git switch -c name` (or `git checkout -b`) creates and switches.", topic: "Git" },
      { prompt: "What is the time complexity of binary search?", options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"], answerIndex: 1, explanation: "Each step halves the search space.", topic: "Algorithms" },
      { prompt: "Which cloud model gives you virtual machines you manage?", options: ["SaaS", "PaaS", "IaaS", "FaaS"], answerIndex: 2, explanation: "Infrastructure-as-a-Service exposes VMs, storage and networks.", topic: "Cloud" },
      { prompt: "What does an LLM 'prompt' primarily provide?", options: ["Training data", "Instructions and context", "Model weights", "GPU memory"], answerIndex: 1, explanation: "A prompt gives the model instructions and context at inference time.", topic: "AI" },
      { prompt: "Which Agile ceremony reviews how the team worked?", options: ["Sprint planning", "Daily stand-up", "Retrospective", "Backlog refinement"], answerIndex: 2, explanation: "Retrospectives inspect and adapt the team's process.", topic: "Agile" },
      { prompt: "Which of these is NOT a JavaScript primitive?", options: ["string", "boolean", "object", "symbol"], answerIndex: 2, explanation: "Objects are reference types, not primitives.", topic: "JavaScript" },
      { prompt: "What does CI in CI/CD stand for?", options: ["Code Inspection", "Continuous Integration", "Cloud Infrastructure", "Central Index"], answerIndex: 1, explanation: "Continuous Integration merges and tests changes frequently.", topic: "DevOps" },
      { prompt: "Which Python keyword defines a generator's yielded value?", options: ["return", "yield", "await", "lambda"], answerIndex: 1, explanation: "`yield` produces values lazily from a generator.", topic: "Python" },
      { prompt: "Which principle says a class should have one reason to change?", options: ["Open/Closed", "Single Responsibility", "Liskov", "Dependency Inversion"], answerIndex: 1, explanation: "SRP: one responsibility per class.", topic: "Design" },
    ],
  };
  switch (i.kind) {
    case "QUIZ_QUESTIONS":
      return { items: pool.default.slice(0, i.count).map((q) => ({ ...q, topic: q.topic })) };
    case "ACTIVITY_IDEAS":
      return { items: [
        { title: `${t} Escape Room`, type: "ESCAPE_ROOM", summary: `${team ? "Squads" : "Players"} crack ${t.toLowerCase()} puzzles to unlock five virtual doors in ${i.durationMinutes} minutes.`, howItWorks: "Each door is a mission stage with a code answer. First squad through all doors wins.", materials: "Mission Studio (multi-stage mission), 5 puzzles, leaderboard" },
        { title: `${t} Speed Battle`, type: "LIVE_QUIZ", summary: `A fast live quiz for ${i.audienceSize} candidates with speed bonuses.`, howItWorks: "Host runs a Speed-mode quiz; top 3 get bonus XP.", materials: "Quiz Studio, 12 questions, projector screen" },
        { title: `Pitch the Future: ${t}`, type: "INNOVATION_PITCH", summary: "Teams pitch a 3-minute idea solving a real campus or city problem.", howItWorks: "Submit a 3-slide deck and a 2-minute video; evaluators score with a rubric.", materials: "Rubric, evaluators, submission form" },
        { title: `${t} Treasure Hunt`, type: "TREASURE_HUNT", summary: "Clues hidden across HexaVerse pages lead to a final passphrase.", howItWorks: "Hidden mission with CLUE stages; first 50 finishers win a badge.", materials: "Mission Studio, 4 clues" },
        { title: "Meet Your Future Mentor", type: "WEBINAR", summary: "A 30-minute AMA with a recent Segue graduate.", howItWorks: "Collect questions in the community thread beforehand.", materials: "Meeting link, community thread" },
      ].slice(0, i.count) };
    case "PUZZLE_CLUES":
      return { items: [
        { clue: "I have keys but open no locks; I have space but no room. What am I?", answer: "keyboard", hint: "You're touching me right now." },
        { clue: "Reverse me and I'm still a palindrome-loving language of the web's first scripts. 3 letters.", answer: "php", hint: "Starts with P." },
        { clue: "Decode: 48 45 58 41 (hex → ASCII)", answer: "hexa", hint: "Base 16 to letters." },
        { clue: "I'm the only house whose name is also a fabled bird reborn from ashes.", answer: "phoenix", hint: "Red house." },
        { clue: "Count the bits in 255 when written in binary.", answer: "8", hint: "11111111" },
      ].slice(0, i.count) };
    case "MYSTERY_STORY":
      return { title: `The ${t} Paradox`, premise: "The HexaVerse core has been scrambled by an unknown agent. Candidates must trace the glitch back in time.", acts: [
        { title: "Act I — The Glitch", scene: "Leaderboards are showing numbers in hexadecimal.", clue: "Convert 0x2A to decimal.", answer: "42" },
        { title: "Act II — The Witness", scene: "A log file mentions a branch that was never merged.", clue: "Which Git command shows commits from all branches?", answer: "git log --all" },
        { title: "Act III — The Reveal", scene: "The agent left a signature: a house colour in RGB.", clue: "Which house is #7c3aed?", answer: "nova" },
      ], finale: "The agent was a forgotten cron job. Order is restored and the winning squad earns the Time Lord badge." };
    case "HOST_SCRIPT":
      return { sections: [
        { minute: "0:00", say: `Welcome to ${t} night! I'm your host. Grab your phones and join with the code on screen.`, do: "Show join screen; play intro music." },
        { minute: "0:03", say: "Quick rules: faster correct answers earn more points. No searching, just instinct!", do: "Show rules slide." },
        { minute: "0:05", say: "Question one is coming… 3, 2, 1!", do: "Start quiz." },
        { minute: `${Math.max(10, i.durationMinutes - 5)}:00`, say: "Final question — it's worth triple!", do: "Advance to boss question." },
        { minute: `${i.durationMinutes}:00`, say: "Let's crown our champions! Thank you all — see you in the Arena.", do: "Show podium; announce rewards." },
      ] };
    case "INSTRUCTIONS":
      return { title: `How to play: ${t} Challenge`, steps: ["Register from the activity page.", team ? "Create a squad or join one with a code." : "Make sure you're signed in on your phone or laptop.", "Join on time — the host will start promptly.", "Answer within the timer.", "Check results and claim your XP."], rules: ["Be respectful in chat.", "One account per person.", "Host decisions are final."], faq: [{ q: "Is this mandatory?", a: "No. All HexaVerse activities are optional and don't affect your onboarding." }, { q: "Can I join late?", a: "Yes, but you'll miss earlier questions." }] };
    case "SCORING":
      return { rules: [{ action: "Correct answer", points: 100 }, { action: "Speed bonus (max)", points: 50 }, { action: "Streak bonus per answer", points: 10 }, { action: "Team participation (all members answered)", points: 25 }], tiebreak: "Lowest total response time wins.", notes: "Points are recreational and never used for hiring decisions." };
    case "RUBRIC":
      return { criteria: [
        { key: "innovation", label: "Innovation", max: 10, weight: 25, description: "Originality of the idea" },
        { key: "technical", label: "Technical implementation", max: 10, weight: 25, description: "Quality and feasibility" },
        { key: "business", label: "Business relevance", max: 10, weight: 20, description: "Value to users or clients" },
        { key: "presentation", label: "Presentation", max: 10, weight: 15, description: "Clarity and storytelling" },
        { key: "problem", label: "Problem-solving", max: 10, weight: 15, description: "Understanding of the problem" },
      ] };
    case "PROMO":
      return { items: [
        { headline: `${t} drops this week ⚡`, body: `Join ${i.audienceSize}+ future Hexawarians for a ${i.durationMinutes}-minute ${team ? "squad" : "solo"} challenge. XP, HexaCoins and bragging rights await.`, cta: "Join Now" },
        { headline: "Your house needs you", body: "Every point you earn lifts your house up the leaderboard. Show up, play, and climb.", cta: "Join Us" },
      ].slice(0, i.count) };
    case "FEEDBACK_QUESTIONS":
      return { items: [
        { question: "How much did you enjoy this activity?", type: "RATING", options: [] },
        { question: "Was the difficulty right for you?", type: "CHOICE", options: ["Too easy", "Just right", "Too hard"] },
        { question: "What should we do differently next time?", type: "TEXT", options: [] },
        { question: "Would you recommend this activity to a friend in your batch?", type: "CHOICE", options: ["Yes", "Maybe", "No"] },
      ].slice(0, i.count) };
  }
}

async function callLlm(i: AiInput) {
  const userPrompt = `Task: ${i.kind.replace(/_/g, " ").toLowerCase()}.\nAudience: ${i.audienceSize} people, experience: ${i.experience}.\nDuration: ${i.durationMinutes} minutes. Objective: ${i.objective}. Theme: ${i.theme}. Difficulty: ${i.difficulty}. Participation: ${i.participation}. Number of items: ${i.count}.\nReturn JSON with this exact shape: ${SCHEMAS[i.kind]}`;
  const res = await fetch(env.llmUrl, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.llmKey}` },
    body: JSON.stringify({ model: env.llmModel, temperature: 0.7, response_format: { type: "json_object" }, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: userPrompt }] }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw badRequest(`AI provider error (${res.status})`);
  const data = await res.json();
  const text: string = data.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(text.replace(/^```json\s*|```$/g, ""));
  } catch {
    throw badRequest("The AI response was not valid JSON — try again");
  }
}

/** Only the structured brief is sent to the provider — never candidate data. */
export async function generate(input: AiInput, actor: Actor) {
  const useLlm = !!(env.llmUrl && env.llmKey && env.llmModel);
  const output = useLlm ? await callLlm(input) : offline(input);
  const g = await prisma.aiGeneration.create({ data: { kind: input.kind, input: input as Prisma.InputJsonValue, output: output as Prisma.InputJsonValue, provider: useLlm ? env.llmModel : "offline-templates", createdById: actor.id } });
  await audit(actor.id, "ai.generate", "AiGeneration", g.id, { kind: input.kind, provider: g.provider });
  return g;
}

/** Applies an approved (possibly edited) generation into the platform as drafts. */
export async function approve(id: string, edited: unknown, actor: Actor, target?: { bankId?: string }) {
  const g = await prisma.aiGeneration.findUnique({ where: { id } });
  if (!g) throw notFound();
  const out = (edited ?? g.output) as Record<string, unknown>;
  let created: { type: string; id: string }[] = [];
  if (g.kind === "QUIZ_QUESTIONS") {
    if (!target?.bankId) throw badRequest("Choose a question bank");
    const items = (out.items as { prompt: string; options: string[]; answerIndex: number; explanation?: string; topic?: string }[]) ?? [];
    for (const q of items) {
      if (!q.prompt || !Array.isArray(q.options) || q.answerIndex == null) throw badRequest("Every AI question needs a prompt, options and an answer to verify");
      const c = await createQuestion({ bankId: target.bankId, type: "SINGLE", prompt: q.prompt, options: q.options, answer: [Number(q.answerIndex)], explanation: q.explanation ?? null, topic: q.topic ?? null, difficulty: (g.input as AiInput).difficulty, points: 100, timeLimit: 20, tags: ["ai"] }, true);
      created.push({ type: "Question", id: c.id });
    }
  } else if (g.kind === "RUBRIC") {
    const r = await prisma.rubric.create({ data: { name: `AI rubric — ${(g.input as AiInput).theme}`, criteria: (out.criteria ?? []) as Prisma.InputJsonValue } });
    created = [{ type: "Rubric", id: r.id }];
  } else if (g.kind === "PROMO") {
    const item = (out.items as { headline: string; body: string; cta: string }[])?.[0];
    if (item) {
      const a = await prisma.announcement.create({ data: { title: item.headline, body: `${item.body}\n\n${item.cta}`, category: "RECREATIONAL", channels: ["IN_APP"], status: "DRAFT", createdById: actor.id } });
      created = [{ type: "Announcement", id: a.id }];
    }
  } else if (g.kind === "MYSTERY_STORY") {
    const acts = (out.acts as { title: string; scene: string; clue: string; answer: string }[]) ?? [];
    const { sha256 } = await import("../crypto");
    const m = await prisma.mission.create({ data: { title: String(out.title ?? "AI mystery"), description: String(out.premise ?? ""), type: "MULTI_STAGE", active: false, xpReward: 60, coinReward: 20, stages: acts.map((a) => ({ title: a.title, hint: `${a.scene} ${a.clue}`, kind: "CODE", answerHash: sha256(a.answer.toLowerCase().replace(/\s+/g, " ").trim()) })) } });
    created = [{ type: "Mission", id: m.id }];
  }
  await prisma.aiGeneration.update({ where: { id }, data: { status: "APPROVED", output: out as Prisma.InputJsonValue, approvedById: actor.id } });
  await audit(actor.id, "ai.approve", "AiGeneration", id, { created });
  return { created };
}
