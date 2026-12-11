/* Demo data generator. Everything created here is fictional and flagged isDemo where the schema allows. */
import { Prisma, PrismaClient, type ActivityStatus, type ActivityType, type OnboardingStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { DEFAULT_ROLE_PERMISSIONS } from "../permissions";
import { DEFAULT_TEMPLATES } from "../email";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const day = (offset: number, hour = 18, min = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hour, min, 0, 0); return d; };
const utcDay = (offset: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + offset); d.setUTCHours(0, 0, 0, 0); return d; };

const FIRST = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Ishita", "Kabir", "Meera", "Rohan", "Saanvi", "Aditya", "Kavya", "Karthik", "Nila", "Pranav", "Riya", "Siddharth", "Tara", "Varun", "Zoya", "Harini", "Gokul", "Keerthana", "Naveen", "Pooja", "Rahul", "Sneha", "Tarun", "Usha", "Yash", "Divya", "Manoj", "Lakshmi", "Akash", "Bhavana", "Charan", "Deepika", "Farhan", "Gayathri", "Hemant"];
const LAST = ["Sharma", "Iyer", "Reddy", "Nair", "Patel", "Menon", "Rao", "Krishnan", "Gupta", "Das", "Pillai", "Verma", "Kulkarni", "Joshi", "Bose", "Shetty", "Naidu", "Chopra", "Mehta", "Subramanian"];
const COLLEGES = ["Northfield Institute of Technology", "Lakeview College of Engineering", "Sunrise University", "Eastgate Technical Institute", "Riverbend College of Engineering", "Meridian Institute of Science", "Coastal Engineering College", "Highland University"];
const CITIES = ["Chennai", "Bengaluru", "Pune", "Mumbai", "Hyderabad", "Coimbatore", "Noida"];
const TRACKS = ["Java Full Stack", "Python & Data", "Cloud & DevOps", "Testing & Automation", ".NET Full Stack", "Data Engineering"];

export async function seedDemo(prisma: PrismaClient, opts: { password: string; log?: (s: string) => void }) {
  const log = opts.log ?? (() => {});
  seed = 42;
  const pwHash = await bcrypt.hash(opts.password, 10);

  // ── Platform defaults ──
  for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    if (role === "SUPER_ADMIN" || role === "CANDIDATE") continue;
    await prisma.rolePermission.createMany({ data: perms.map((permission) => ({ role: role as never, permission })), skipDuplicates: true });
  }
  for (const t of DEFAULT_TEMPLATES) await prisma.emailTemplate.upsert({ where: { key: t.key }, create: t, update: {} });
  log("defaults");

  // ── Reference data ──
  const houses = await Promise.all([
    { name: "Phoenix", slug: "phoenix", color: "#e11d48", accent: "#fb7185", motto: "Rise. Every. Time." },
    { name: "Titan", slug: "titan", color: "#2563eb", accent: "#60a5fa", motto: "Built to carry the load." },
    { name: "Nova", slug: "nova", color: "#7c3aed", accent: "#a78bfa", motto: "Bright ideas, brighter together." },
    { name: "Shadow", slug: "shadow", color: "#16a34a", accent: "#4ade80", motto: "Quiet minds, sharp moves." },
  ].map((h) => prisma.house.create({ data: h })));
  const batches = await Promise.all(["Segue Batch 1 — Pathfinders", "Segue Batch 2 — Navigators", "Segue Batch 3 — Voyagers"].map((name, i) => prisma.batch.create({ data: { name, startDate: day(30 + i * 30) } })));
  const colleges = await Promise.all(COLLEGES.map((name, i) => prisma.college.create({ data: { name, city: CITIES[i % CITIES.length] } })));
  const tracks = await Promise.all(TRACKS.map((name) => prisma.track.create({ data: { name } })));
  log("reference");

  // ── Staff accounts ──
  const staff = async (email: string, name: string, role: "SUPER_ADMIN" | "ENGAGEMENT_ADMIN" | "EVENT_HOST" | "EVALUATOR") =>
    prisma.user.create({ data: { email, name, role, status: "ACTIVE", passwordHash: pwHash, isDemo: true } });
  const superAdmin = await staff("superadmin@hexaverse.demo", "Sana Admin (Demo)", "SUPER_ADMIN");
  const engAdmin = await staff("engagement@hexaverse.demo", "Ezra Engage (Demo)", "ENGAGEMENT_ADMIN");
  const host = await staff("host@hexaverse.demo", "Hari Host (Demo)", "EVENT_HOST");
  const evaluator = await staff("evaluator@hexaverse.demo", "Eva Luator (Demo)", "EVALUATOR");
  const evaluator2 = await staff("evaluator2@hexaverse.demo", "Ravi Reviewer (Demo)", "EVALUATOR");

  // ── Candidates ──
  const statuses: OnboardingStatus[] = ["AWAITING_ONBOARDING", "AWAITING_ONBOARDING", "AWAITING_ONBOARDING", "ACCOUNT_ACTIVATED", "ONBOARDING_CONFIRMED", "INVITED", "INVITED", "DEFERRED"];
  const candidates: { id: string; houseId: string; batchId: string; active: boolean; engagement: number }[] = [];
  for (let i = 0; i < 200; i++) {
    const isDemoMain = i === 0;
    const first = isDemoMain ? "Nila" : FIRST[i % FIRST.length];
    const last = isDemoMain ? "Demo" : LAST[(i * 7) % LAST.length];
    const status = isDemoMain ? "AWAITING_ONBOARDING" : statuses[i % statuses.length];
    const activated = status !== "INVITED";
    const house = houses[i % 4];
    const batch = batches[i % 3];
    const confirmed = status === "ONBOARDING_CONFIRMED";
    const u = await prisma.user.create({
      data: {
        email: isDemoMain ? "demo.candidate@hexaverse.demo" : `${first}.${last}.${i}@segue.example`.toLowerCase(),
        name: `${first} ${last}`, role: "CANDIDATE", isDemo: true,
        status: activated ? "ACTIVE" : "INVITED", passwordHash: activated ? pwHash : null,
        createdAt: day(-int(20, 60)),
        lastActiveAt: activated ? day(-(i % 5 === 0 ? int(16, 30) : int(0, 6)), int(8, 22)) : null,
        profile: {
          create: {
            candidateCode: `SEG-${String(1000 + i)}`, displayName: isDemoMain ? "NilaCodes" : `${first}${i % 3 === 0 ? last[0] : ""}${i}`,
            avatar: { emoji: pick(["🦊", "🐺", "🦉", "🐉", "🦄", "🐯", "🐼", "🦅", "🐙", "🤖", "👾", "🚀"]), color: pick(["#7c3aed", "#06b6d4", "#e11d48", "#2563eb", "#16a34a", "#f59e0b"]) },
            collegeId: colleges[(i * 3) % colleges.length].id, batchId: batch.id, trackId: tracks[i % tracks.length].id,
            graduationYear: 2026, location: CITIES[i % CITIES.length], offerCategory: i % 5 === 0 ? "Premier" : "GET",
            onboardingStatus: status, onboardingDateConfirmed: confirmed, expectedOnboardingDate: confirmed ? day(int(20, 60), 9) : null,
            houseId: house.id, welcomeCompletedAt: activated ? day(-int(5, 40)) : null, consentAt: activated ? day(-int(5, 40)) : null,
            tags: i % 9 === 0 ? ["coding-club"] : [], streakDays: activated ? int(0, 9) : 0,
          },
        },
      },
    });
    candidates.push({ id: u.id, houseId: house.id, batchId: batch.id, active: activated, engagement: isDemoMain ? 0.9 : rnd() });
  }
  const demoCand = candidates[0];
  log("candidates");

  // groups
  const g = await prisma.candidateGroup.create({ data: { name: "Coding club alumni", description: "Candidates who were in college coding clubs" } });
  await prisma.candidateGroupMember.createMany({ data: candidates.filter((_, i) => i % 9 === 0).map((c) => ({ groupId: g.id, userId: c.id })) });

  // ── Achievements ──
  const achDefs = [
    ["first_mission", "First Mission", "Completed your welcome journey and stepped into HexaVerse.", "rocket", "COMMON", { type: "WELCOME", threshold: 1 }],
    ["quiz_champion", "Quiz Champion", "Finished first in a live quiz.", "crown", "EPIC", { type: "QUIZ_WINS", threshold: 1 }],
    ["team_player", "Team Player", "Joined a team for a squad activity.", "users", "COMMON", { type: "TEAM_ACTIVITIES", threshold: 1 }],
    ["code_master", "Code Master", "Submitted three coding challenges.", "code", "RARE", { type: "CODE_CHALLENGES", threshold: 3 }],
    ["innovation_pioneer", "Innovation Pioneer", "Submitted an entry to a hackathon, designathon or pitch.", "lightbulb", "RARE", { type: "INNOVATION_SUBMISSIONS", threshold: 1 }],
    ["community_hero", "Community Hero", "Posted 10 helpful messages in the community.", "heart", "RARE", { type: "COMMUNITY_POSTS", threshold: 10 }],
    ["puzzle_master", "Puzzle Master", "Played 10 games in the Play Arena.", "puzzle", "RARE", { type: "GAMES_PLAYED", threshold: 10 }],
    ["event_explorer", "Event Explorer", "Took part in 5 activities.", "compass", "COMMON", { type: "ACTIVITIES_COMPLETED", threshold: 5 }],
    ["house_champion", "House Champion", "Your house topped the season (awarded by admins).", "shield", "EPIC", { type: "HOUSE_RANK_1", threshold: 1 }],
    ["season_legend", "Season Legend", "Reached tier 5 in a season.", "star", "LEGENDARY", { type: "SEASON_TIER", threshold: 5 }],
    ["xp_500", "Rising Star", "Earned 500 XP.", "sparkles", "COMMON", { type: "XP_TOTAL", threshold: 500 }],
    ["learner", "Curious Mind", "Completed 3 learning resources.", "book", "COMMON", { type: "LEARNING_COMPLETED", threshold: 3 }],
  ] as const;
  const ach: Record<string, string> = {};
  for (const [key, name, description, icon, rarity, criteria] of achDefs) {
    const a = await prisma.achievement.create({ data: { key, name, description, icon, rarity, criteria, xpBonus: rarity === "LEGENDARY" ? 200 : rarity === "EPIC" ? 100 : 25, coinBonus: rarity === "COMMON" ? 10 : 30 } });
    ach[key] = a.id;
  }

  // ── Season ──
  const season = await prisma.season.create({
    data: {
      name: "Operation Genesis", theme: "Origins", storyline: "Before HexaVerse had a name, a signal pulsed from the core. Four houses answered. Each quest you complete restores a fragment of the origin code — and brings your house closer to the Genesis Cup.",
      startAt: day(-35, 0), endAt: day(40, 23),
      tiers: [
        { tier: 1, points: 50, reward: "Genesis initiate badge" }, { tier: 2, points: 150, reward: "25 HexaCoins" }, { tier: 3, points: 300, reward: "Neon profile theme" },
        { tier: 4, points: 500, reward: "Origin avatar frame" }, { tier: 5, points: 800, reward: "Season Legend badge" }, { tier: 6, points: 1200, reward: "Genesis finale VIP seat" },
      ],
    },
  });
  await prisma.season.create({ data: { name: "The Time Paradox", theme: "Time travel", storyline: "Something is rewriting history in the HexaVerse logs.", startAt: day(41, 0), endAt: day(100, 23), active: true, tiers: [{ tier: 1, points: 60, reward: "Chrono badge" }, { tier: 2, points: 200, reward: "30 HexaCoins" }] } });

  // ── Question bank ──
  const bank = await prisma.questionBank.create({ data: { name: "Tech Foundations", description: "Programming, web, data and cloud basics" } });
  const bank2 = await prisma.questionBank.create({ data: { name: "Hexaware & Segue Culture", description: "Fun facts about the programme and teamwork" } });
  const Q = async (b: string, type: string, prompt: string, options: unknown, answer: unknown, extra: Partial<{ code: string; explanation: string; topic: string; difficulty: string; points: number; timeLimit: number }> = {}) =>
    prisma.question.create({ data: { bankId: b, type: type as never, prompt, options: options as Prisma.InputJsonValue, answer: answer as Prisma.InputJsonValue, explanation: extra.explanation, topic: extra.topic, difficulty: extra.difficulty ?? "MEDIUM", points: extra.points ?? 100, timeLimit: extra.timeLimit ?? 20, code: extra.code, tags: [] } });
  const qs = [
    await Q(bank.id, "SINGLE", "Which data structure follows First-In-First-Out?", ["Stack", "Queue", "Tree", "Heap"], [1], { topic: "Data structures", explanation: "Queues remove items in arrival order." }),
    await Q(bank.id, "SINGLE", "What does HTTP status code 201 mean?", ["OK", "Created", "Accepted", "No content"], [1], { topic: "Web", explanation: "201 Created — a resource was created." }),
    await Q(bank.id, "MULTIPLE", "Which of these are JavaScript primitive types?", ["string", "array", "symbol", "object"], [0, 2], { topic: "JavaScript", explanation: "Arrays and objects are reference types." }),
    await Q(bank.id, "TRUE_FALSE", "Git is a centralised version control system.", ["True", "False"], [1], { topic: "Git", explanation: "Git is distributed.", difficulty: "EASY", timeLimit: 15 }),
    await Q(bank.id, "CODE_OUTPUT", "What does this Python print?", ["[1, 2]", "[1, 2, 3]", "[2, 3]", "Error"], [2], { code: "nums = [1, 2, 3]\nprint(nums[1:])", topic: "Python" }),
    await Q(bank.id, "FILL_BLANK", "The SQL keyword used to remove duplicate rows from a result is ____.", null, ["DISTINCT"], { topic: "SQL", explanation: "SELECT DISTINCT …" }),
    await Q(bank.id, "NUMERIC", "How many bits are there in 2 bytes?", null, { value: 16, tolerance: 0 }, { topic: "Basics", difficulty: "EASY", timeLimit: 15 }),
    await Q(bank.id, "ORDER", "Arrange these from smallest to largest time complexity.", ["O(1)", "O(log n)", "O(n)", "O(n²)"], [0, 1, 2, 3], { topic: "Algorithms", points: 150, timeLimit: 30 }),
    await Q(bank.id, "MATCH", "Match each cloud model to what you manage.", { left: ["IaaS", "PaaS", "SaaS"], right: ["VMs and OS", "Your app code", "Just your data"] }, [0, 1, 2], { topic: "Cloud", points: 150, timeLimit: 30 }),
    await Q(bank.id, "SINGLE", "Binary search runs in…", ["O(n)", "O(log n)", "O(n log n)", "O(1)"], [1], { topic: "Algorithms" }),
    await Q(bank.id, "SINGLE", "Which SQL clause filters groups after aggregation?", ["WHERE", "HAVING", "ORDER BY", "GROUP BY"], [1], { topic: "SQL" }),
    await Q(bank.id, "SINGLE", "Which command creates and switches to a new Git branch?", ["git branch -d x", "git switch -c x", "git merge x", "git stash x"], [1], { topic: "Git" }),
    await Q(bank2.id, "SINGLE", "In HexaVerse, which house is represented by purple?", ["Phoenix", "Titan", "Nova", "Shadow"], [2], { topic: "HexaVerse", difficulty: "EASY" }),
    await Q(bank2.id, "TRUE_FALSE", "Taking part in HexaVerse activities is optional.", ["True", "False"], [0], { topic: "HexaVerse", difficulty: "EASY", explanation: "Always optional — and never affects onboarding." }),
    await Q(bank2.id, "SINGLE", "Which Agile ceremony is about improving how the team works?", ["Sprint planning", "Daily stand-up", "Retrospective", "Sprint review"], [2], { topic: "Agile" }),
    await Q(bank2.id, "OPEN", "In one sentence: what are you most excited to learn in your first month?", null, null, { topic: "Reflection", points: 0, timeLimit: 45 }),
  ];
  const mkQuiz = async (title: string, mode: string, ids: string[], settings: object) =>
    prisma.quiz.create({ data: { title, mode, settings, createdById: engAdmin.id, questions: { create: ids.map((questionId, order) => ({ questionId, order })) } } });
  const liveQuiz = await mkQuiz("Friday Tech Showdown", "CLASSIC", qs.slice(0, 10).map((q) => q.id), { randomizeOptions: true, speedBonus: true, showExplanations: true });
  const speedQuiz = await mkQuiz("Speed Battle: Git & SQL", "SPEED", [qs[3].id, qs[5].id, qs[10].id, qs[11].id, qs[1].id], { speedBonus: true });
  const practice = await mkQuiz("Warm-up practice: Tech Foundations", "PRACTICE", qs.slice(0, 8).map((q) => q.id), { randomizeQuestions: true, showExplanations: true });
  const culture = await mkQuiz("Know Your HexaVerse", "TEAM", [qs[12].id, qs[13].id, qs[14].id, qs[0].id, qs[3].id], { speedBonus: true });
  log("quizzes");

  // ── Games ──
  const gameDefs = [
    { slug: "memory-matrix", name: "Memory Matrix", builtinKey: "memory", category: "Puzzle", tagline: "Flip, remember, match all eight pairs.", description: "Classic memory challenge with tech icons. Fewer moves and faster times score higher.", featured: true, minPlayers: 1, maxPlayers: 1, scoring: { higherIsBetter: true } },
    { slug: "reflex-rush", name: "Reflex Rush", builtinKey: "reaction", category: "Arcade", tagline: "Tap the moment the hex turns cyan.", description: "Five rounds of pure reaction time. Don't jump early!", minPlayers: 1, maxPlayers: 1, scoring: { higherIsBetter: true } },
    { slug: "word-warp", name: "Word Warp", builtinKey: "scramble", category: "Word", tagline: "Unscramble eight tech words against the clock.", description: "Every word is a term you'll hear in your first sprint.", minPlayers: 1, maxPlayers: 1, scoring: { higherIsBetter: true } },
    { slug: "logic-labyrinth", name: "Logic Labyrinth", builtinKey: "logic", category: "Puzzle", tagline: "Crack six number sequences.", description: "Spot the rule, predict the next number. Speed earns a bonus.", minPlayers: 1, maxPlayers: 1, scoring: { higherIsBetter: true } },
    { slug: "trivia-clash", name: "Trivia Clash", builtinKey: "trivia", category: "Multiplayer", tagline: "Create a room, invite your batch, battle live.", description: "Up to 30 players answer the same questions in real time. Fastest correct answers win.", featured: true, minPlayers: 2, maxPlayers: 30, scoring: { higherIsBetter: true } },
    { slug: "cipher-squad", name: "Cipher Squad", builtinKey: "codebreaker", category: "Co-op", tagline: "Work together to crack a 4-digit code.", description: "Share one guess board with your squad. Bulls are right digits in the right place; cows are right digits in the wrong place.", minPlayers: 1, maxPlayers: 6, scoring: { higherIsBetter: true } },
  ];
  const games: Record<string, string> = {};
  for (const gd of gameDefs) {
    const gm = await prisma.game.create({ data: { ...gd, integrationMode: "BUILTIN", xpPerPlay: 10, coinsPerPlay: 2, dailyRewardCap: 3 } });
    games[gd.builtinKey] = gm.id;
  }
  const battle = await prisma.game.create({ data: { slug: "hexa-battlegrounds", name: "HexaBattlegrounds", category: "Strategy", integrationMode: "INTEGRATED", tagline: "Squad strategy battles across the hex map.", description: "Independently developed multiplayer strategy game connected through the HexaVerse Game SDK. Configure its URL and secret in the Game Studio.", url: "https://battlegrounds.example.com/play", allowedOrigin: "https://battlegrounds.example.com", webhookSecret: "hvsk_demo_battlegrounds_secret_change_me", minPlayers: 2, maxPlayers: 120, featured: true, xpPerPlay: 25, coinsPerPlay: 5, scoring: { higherIsBetter: true, maxScore: 100000 }, instructions: "Join with your squad. Results are sent back to HexaVerse automatically." } });
  await prisma.game.create({ data: { slug: "hexa-auction", name: "HexaAuction", category: "Strategy", integrationMode: "EXTERNAL", tagline: "Bid smart. Build the best tech stack.", description: "Externally hosted auction game. Results are uploaded by the host after each session.", url: "https://auction.example.com", minPlayers: 4, maxPlayers: 60, xpPerPlay: 20 } });
  await prisma.game.create({ data: { slug: "shadow-hunt", name: "Shadow Hunt", category: "Mystery", integrationMode: "EMBED", tagline: "Find the impostor before the lights go out.", description: "Embedded mystery game (requires an allow-listed origin).", url: "https://shadowhunt.example.com/embed", allowedOrigin: "https://shadowhunt.example.com", minPlayers: 4, maxPlayers: 12, active: false } });
  log("games");

  // ── Rubric ──
  const rubric = await prisma.rubric.create({ data: { name: "Innovation rubric (standard)", criteria: [
    { key: "innovation", label: "Innovation", max: 10, weight: 25 }, { key: "technical", label: "Technical implementation", max: 10, weight: 25 },
    { key: "business", label: "Business relevance", max: 10, weight: 20 }, { key: "presentation", label: "Presentation", max: 10, weight: 15 }, { key: "problem", label: "Problem-solving", max: 10, weight: 15 },
  ] } });
  const codeRubric = await prisma.rubric.create({ data: { name: "Coding challenge rubric", criteria: [{ key: "correctness", label: "Correctness", max: 10, weight: 50 }, { key: "quality", label: "Code quality", max: 10, weight: 30 }, { key: "efficiency", label: "Efficiency", max: 10, weight: 20 }] } });

  // ── Activities ──
  const act = async (type: ActivityType, status: ActivityStatus, title: string, o: Partial<Prisma.ActivityUncheckedCreateInput> = {}) =>
    prisma.activity.create({ data: { type, status, title, description: o.description ?? `${title} — an optional HexaVerse experience for Segue candidates.`, isDemo: true, createdById: engAdmin.id, publishedAt: status === "DRAFT" ? null : day(-10), participationXp: 20, winnerXp: 60, participationCoins: 5, winnerCoins: 30, ...o } });

  const welcomeWebinar = await act("WEBINAR", "RESULTS_PUBLISHED", "Welcome to Segue: Meet the Engagement Team", { summary: "Kick-off session: what Segue is, how HexaVerse works, Q&A.", startAt: day(-28, 17), endAt: day(-28, 18), meetingUrl: "https://meet.example.com/segue-kickoff", resultsPublishedAt: day(-27), certificateEnabled: true });
  const codeSprint = await act("CODING_CHALLENGE", "RESULTS_PUBLISHED", "Code Sprint #1: Array Adventures", { summary: "Five warm-up problems on arrays and strings.", startAt: day(-20, 10), endAt: day(-13, 23), rubricId: codeRubric.id, scoringMode: "MANUAL", resultsPublishedAt: day(-11), achievementId: ach.code_master, instructions: "Solve the problems in any language. Submit a GitHub repository link." });
  const pastQuiz = await act("LIVE_QUIZ", "RESULTS_PUBLISHED", "Thursday Trivia Night", { summary: "Live tech trivia with the whole batch.", quizId: speedQuiz.id, startAt: day(-6, 19), endAt: day(-6, 20), resultsPublishedAt: day(-6), achievementId: ach.quiz_champion });
  const liveNow = await act("LIVE_QUIZ", "LIVE", "Friday Tech Showdown — LIVE", { summary: "The lobby is open! Join with the code on screen.", quizId: liveQuiz.id, startAt: day(0, new Date().getHours(), 0), endAt: day(0, 23, 0), registrationRequired: false, registrationOpensAt: day(-3) });
  const cultureQuiz = await act("LIVE_QUIZ", "REGISTRATION_OPEN", "House Cup Quiz: Know Your HexaVerse", { summary: "Team battle — your house is your team.", quizId: culture.id, startAt: day(2, 18), endAt: day(2, 19), registrationOpensAt: day(-2), registrationDeadline: day(2, 17), maxParticipants: 150 });
  const designathon = await act("DESIGNATHON", "REGISTRATION_OPEN", "Gen AI Designathon: Campus of the Future", { summary: "Design an AI-powered experience for your future workplace. Teams of 2–4.", description: "Use generative AI to design a product that makes life better for a new joiner in their first 90 days. Submit a 5-slide deck and a short demo video. Evaluated on innovation, technical approach, business relevance, presentation and problem-solving.", participation: "TEAM", minTeamSize: 2, maxTeamSize: 4, startAt: day(-1, 9), endAt: day(9, 23), registrationOpensAt: day(-5), registrationDeadline: day(6, 23), rubricId: rubric.id, scoringMode: "MANUAL", maxParticipants: 120, certificateEnabled: true, achievementId: ach.innovation_pioneer, winnerXp: 150, winnerCoins: 80 });
  const workshop = await act("WORKSHOP", "REGISTRATION_OPEN", "Prompt Engineering 101", { summary: "Hands-on workshop: writing prompts that actually work.", startAt: day(4, 16), endAt: day(4, 17, 30), registrationOpensAt: day(-4), meetingUrl: "https://meet.example.com/prompting", maxParticipants: 80, audience: { trackIds: [tracks[1].id, tracks[5].id] } });
  const selfPaced = await act("SELF_PACED_QUIZ", "REGISTRATION_OPEN", "Warm-up: Tech Foundations Practice", { summary: "Ten minutes, eight questions, instant feedback.", quizId: practice.id, registrationRequired: false, startAt: day(-7, 0), endAt: day(21, 23), registrationOpensAt: day(-7) });
  const hunt = await act("TREASURE_HUNT", "SCHEDULED", "The Genesis Treasure Hunt", { summary: "Clues are hidden all over HexaVerse. Can you find them?", startAt: day(7, 18), endAt: day(8, 22), registrationOpensAt: day(3, 10), participation: "TEAM", minTeamSize: 1, maxTeamSize: 3 });
  const battleEvent = await act("MULTIPLAYER_GAME", "REGISTRATION_OPEN", "HexaBattlegrounds: House Skirmish", { summary: "Squad strategy showdown powered by HexaBattlegrounds.", gameId: battle.id, startAt: day(5, 19), endAt: day(5, 21), registrationOpensAt: day(-1), maxParticipants: 120 });
  await act("INNOVATION_PITCH", "DRAFT", "HexaPitch: 3-minute ideas", { summary: "Draft — pitch an idea in 3 minutes.", rubricId: rubric.id, scoringMode: "MANUAL" });
  await act("POLL", "COMPLETED", "Which workshop should we run next?", { summary: "Quick poll", startAt: day(-9, 9), endAt: day(-8, 9) });
  await prisma.activity.create({ data: { type: "LIVE_QUIZ", title: "Template: Weekly Live Quiz", description: "Reusable weekly quiz template.", isTemplate: true, templateName: "Weekly Live Quiz", status: "DRAFT", createdById: engAdmin.id, participationXp: 20, winnerXp: 50 } });
  await prisma.activityStaff.createMany({ data: [
    { activityId: liveNow.id, userId: host.id, role: "HOST" }, { activityId: cultureQuiz.id, userId: host.id, role: "HOST" }, { activityId: battleEvent.id, userId: host.id, role: "HOST" },
    { activityId: designathon.id, userId: evaluator.id, role: "EVALUATOR" }, { activityId: designathon.id, userId: evaluator2.id, role: "EVALUATOR" }, { activityId: codeSprint.id, userId: evaluator.id, role: "EVALUATOR" },
  ] });
  log("activities");

  // ── Historical participation, XP and coins ──
  const active = candidates.filter((c) => c.active);
  const xpRows: Prisma.XpTransactionCreateManyInput[] = [];
  const coinRows: { userId: string; amount: number; reason: string; sourceType: string; key: string; at: Date }[] = [];
  const events: Prisma.EngagementEventCreateManyInput[] = [];
  const addXp = (userId: string, houseId: string, amount: number, reason: string, sourceType: string, key: string, at: Date, sourceId?: string) =>
    xpRows.push({ userId, houseId, amount, reason, sourceType, idempotencyKey: `xp:${key}`, createdAt: at, sourceId, seasonId: at >= day(-35, 0) ? season.id : null });

  for (const c of active) {
    addXp(c.id, c.houseId, 50, "Completed welcome journey", "WELCOME", `welcome:${c.id}`, day(-int(20, 40)));
    coinRows.push({ userId: c.id, amount: 25, reason: "Welcome bonus", sourceType: "WELCOME", key: `coin:welcome:${c.id}`, at: day(-30) });
    const activeDays = Math.round(c.engagement * 30);
    for (let d = 0; d < activeDays; d++) {
      const off = -int(0, 44);
      events.push({ userId: c.id, type: "ACTIVE", day: utcDay(off), createdAt: day(off, int(8, 22)) });
      if (rnd() < 0.5) events.push({ userId: c.id, type: pick(["GAME", "QUIZ", "LEARN", "COMMUNITY", "REGISTER"]), day: utcDay(off), createdAt: day(off, int(8, 22)) });
    }
  }
  // past activities registrations & attendance
  const completed = [welcomeWebinar, codeSprint, pastQuiz];
  for (const a of completed) {
    const regs = active.filter((c) => rnd() < 0.25 + c.engagement * 0.6);
    let rank = 0;
    const scored = regs.map((c) => ({ c, score: a.type === "WEBINAR" ? null : Math.round(40 + rnd() * 60), attended: rnd() < 0.85 })).sort((x, y) => (y.score ?? 0) - (x.score ?? 0));
    for (const { c, score, attended } of scored) {
      const r = attended && score != null ? ++rank : null;
      await prisma.registration.create({ data: { activityId: a.id, userId: c.id, status: "REGISTERED", attendedAt: attended ? a.startAt : null, score: attended ? score : null, rank: r, createdAt: day(-30) } });
      events.push({ userId: c.id, type: "REGISTER", refId: a.id, day: utcDay(-29), createdAt: day(-29) });
      if (attended) {
        events.push({ userId: c.id, type: "ATTEND", refId: a.id, day: utcDay(-25), createdAt: a.startAt! });
        addXp(c.id, c.houseId, a.participationXp, `Took part in ${a.title}`, "ACTIVITY", `act:${a.id}:part:${c.id}`, a.endAt!, a.id);
        coinRows.push({ userId: c.id, amount: a.participationCoins, reason: `Took part in ${a.title}`, sourceType: "ACTIVITY", key: `coin:act:${a.id}:part:${c.id}`, at: a.endAt! });
        if (r && r <= 3) {
          addXp(c.id, c.houseId, a.winnerXp, `Rank #${r} in ${a.title}`, "ACTIVITY", `act:${a.id}:win:${c.id}`, a.endAt!, a.id);
          coinRows.push({ userId: c.id, amount: a.winnerCoins, reason: `Rank #${r} in ${a.title}`, sourceType: "ACTIVITY", key: `coin:act:${a.id}:win:${c.id}`, at: a.endAt! });
        }
        if (a.certificateEnabled) await prisma.certificate.create({ data: { code: `HXV-DEMO${a.id.slice(-4).toUpperCase()}${c.id.slice(-5).toUpperCase()}`, userId: c.id, activityId: a.id, title: a.title, kind: r && r <= 3 ? "WINNER" : "PARTICIPATION", issuedAt: a.endAt! } });
        if (a.type === "CODING_CHALLENGE") await prisma.submission.create({ data: { activityId: a.id, userId: c.id, title: "Array Adventures solutions", links: [{ kind: "GITHUB", url: `https://github.com/example/segue-${c.id.slice(-6)}` }], status: "SCORED", finalScore: score, submittedAt: day(-15) } });
      }
    }
    await prisma.feedback.createMany({ data: scored.filter((s) => s.attended).slice(0, 25).map(({ c }) => ({ activityId: a.id, userId: c.id, rating: int(3, 5), comment: rnd() < 0.3 ? pick(["Loved it!", "More of these please", "Great energy", "A bit long but fun", "Learned something new"]) : null })), skipDuplicates: true });
  }
  // upcoming registrations
  for (const a of [cultureQuiz, designathon, workshop, battleEvent]) {
    for (const c of active.filter((x) => rnd() < 0.15 + x.engagement * 0.35).slice(0, a.maxParticipants ?? 999)) {
      if (a.id === workshop.id) {
        const p = await prisma.candidateProfile.findUnique({ where: { userId: c.id } });
        if (![tracks[1].id, tracks[5].id].includes(p!.trackId!)) continue;
      }
      if (a.id === designathon.id) continue;
      await prisma.registration.create({ data: { activityId: a.id, userId: c.id, status: "REGISTERED" } });
    }
  }
  // designathon teams + submissions
  const dTeams = ["Neural Nomads", "Prompt Pirates", "Byte Brigade", "Pixel Pioneers", "Cloud Nine", "Data Dynamos"];
  let ci = 5;
  for (const [ti, name] of dTeams.entries()) {
    const members = active.slice(ci, ci + int(2, 4)); ci += members.length + 2;
    const team = await prisma.team.create({ data: { activityId: designathon.id, name, joinCode: `DT${ti}X${int(100, 999)}`, captainId: members[0].id, members: { create: members.map((m) => ({ userId: m.id })) } } });
    for (const m of members) await prisma.registration.create({ data: { activityId: designathon.id, userId: m.id, status: "REGISTERED", teamId: team.id } });
    if (ti < 4) {
      const sub = await prisma.submission.create({ data: { activityId: designathon.id, userId: members[0].id, teamId: team.id, title: `${name}: ${pick(["Onboarding buddy bot", "First-week navigator", "Skill-gap radar", "Smart desk booking", "Mentor matchmaker"])}`, text: "Our concept uses a retrieval-augmented assistant that answers new-joiner questions using approved policy documents, nudges them through their first-week checklist and connects them to mentors with similar interests.", links: [{ kind: "SLIDES", url: "https://slides.example.com/deck" }, { kind: "VIDEO", url: "https://video.example.com/demo" }] } });
      if (ti < 2) await prisma.evaluation.create({ data: { submissionId: sub.id, evaluatorId: evaluator2.id, scores: { innovation: 8, technical: 7, business: 8, presentation: 7, problem: 8 }, total: 76.5, feedback: "Strong problem framing; tighten the demo.", status: "SUBMITTED", submittedAt: day(-1) } });
      await prisma.submission.update({ where: { id: sub.id }, data: { status: ti < 2 ? "UNDER_REVIEW" : "SUBMITTED" } });
    }
  }
  // game results
  const gameRows: Prisma.GameResultCreateManyInput[] = [];
  for (const c of active) {
    const plays = Math.round(c.engagement * 12);
    for (let p = 0; p < plays; p++) {
      const key = pick(["memory", "reaction", "scramble", "logic"] as const);
      const at = day(-int(0, 30), int(8, 23));
      const score = key === "memory" ? int(900, 1900) : key === "reaction" ? int(550, 780) : key === "scramble" ? int(300, 1000) : int(450, 1100);
      gameRows.push({ gameId: games[key], userId: c.id, score, source: "BUILTIN", externalId: `seed:${c.id}:${p}`, createdAt: at, durationMs: int(20000, 120000) });
      if (p < 3) addXp(c.id, c.houseId, 10, "Played a game", "GAME", `game:seed:${c.id}:${p}`, at, games[key]);
    }
  }
  await prisma.gameResult.createMany({ data: gameRows });
  log("history");

  // ── Live quiz sessions (two active) ──
  const lobby = await prisma.quizSession.create({ data: { quizId: liveQuiz.id, activityId: liveNow.id, hostId: host.id, joinCode: "HEXA42", status: "LOBBY", questionOrder: qs.slice(0, 10).map((q) => q.id), optionOrders: Object.fromEntries(qs.slice(0, 10).map((q) => [q.id, Array.isArray(q.options) ? (q.options as unknown[]).map((_, i) => i) : (q.options as { right?: unknown[] } | null)?.right ? [2, 0, 1] : []])) } });
  for (const c of active.slice(1, 19)) await prisma.quizParticipant.create({ data: { sessionId: lobby.id, userId: c.id, nickname: (await prisma.candidateProfile.findUnique({ where: { userId: c.id } }))!.displayName! } });
  const lb = await prisma.quizSession.create({ data: { quizId: speedQuiz.id, hostId: engAdmin.id, joinCode: "SPEED7", status: "LEADERBOARD", currentIndex: 1, questionOrder: [qs[3].id, qs[5].id, qs[10].id, qs[11].id, qs[1].id], questionStartedAt: new Date(Date.now() - 60000), questionEndsAt: new Date(Date.now() - 45000), optionOrders: { [qs[3].id]: [0, 1], [qs[10].id]: [0, 1, 2, 3], [qs[11].id]: [0, 1, 2, 3], [qs[1].id]: [0, 1, 2, 3] } } });
  for (const c of active.slice(20, 34)) await prisma.quizParticipant.create({ data: { sessionId: lb.id, userId: c.id, nickname: (await prisma.candidateProfile.findUnique({ where: { userId: c.id } }))!.displayName!, score: int(0, 380) } });

  // ── Missions ──
  await prisma.mission.createMany({ data: [
    { title: "Daily check-in: Decode the hex", description: "Convert today's hex code to text and enter it.", type: "DAILY", stages: [{ title: "Decode 48 45 58 41", hint: "Hex → ASCII. Four letters.", kind: "CODE", answerHash: sha("hexa") }], startAt: day(-1, 0), endAt: day(1, 23), xpReward: 15, coinReward: 5 },
    { title: "Weekly: Squad up", description: "Take part in any team activity this week.", type: "WEEKLY", stages: [{ title: "Join a team activity", kind: "ACTIVITY", refId: designathon.id }], startAt: day(-3, 0), endAt: day(4, 23), xpReward: 40, coinReward: 15 },
    { title: "Learning: First steps", description: "Finish the Git basics resource in the Learning Hub.", type: "LEARNING", stages: [{ title: "Complete 'Git in 15 minutes'", kind: "ACK" }], xpReward: 20, coinReward: 5 },
    { title: "The Origin Code", description: "A three-stage logic chain hidden in the Genesis storyline.", type: "MULTI_STAGE", seasonId: season.id, stages: [
      { title: "Stage 1: How many houses guard the core?", hint: "Look at the leaderboard.", kind: "CODE", answerHash: sha("4") },
      { title: "Stage 2: Binary 101 in decimal", hint: "Base two.", kind: "CODE", answerHash: sha("5") },
      { title: "Stage 3: Multiply your two answers", hint: "Stage 1 × Stage 2", kind: "CODE", answerHash: sha("20") },
    ], xpReward: 80, coinReward: 30 },
    { title: "The Hidden Signal", description: "Someone left a signal in the HexaVerse footer. You found it — now finish the trail.", type: "HIDDEN", hidden: true, stages: [
      { title: "Find the hidden signal", kind: "CLUE", answerHash: sha("genesis-signal") },
      { title: "What colour is House Nova? (one word)", kind: "CODE", answerHash: sha("purple") },
    ], xpReward: 60, coinReward: 25 },
    { title: "⚡ Surprise drop: Speed decode", description: "First 25 to decode win a rare badge. What is 0x1F in decimal?", type: "SURPRISE", surpriseDrop: true, startAt: day(0, 0), endAt: day(1, 23), maxCompletions: 25, stages: [{ title: "0x1F in decimal", kind: "CODE", answerHash: sha("31") }], xpReward: 50, coinReward: 25 },
    { title: "Community: Say hello", description: "Introduce yourself in the HexaVerse Lounge.", type: "COMMUNITY", stages: [{ title: "Post in any community", kind: "POST" }], xpReward: 15, coinReward: 5 },
  ] });

  // ── Learning ──
  const path = await prisma.learningPathway.create({ data: { title: "Developer launchpad", description: "The essentials every Segue candidate should be comfortable with before Day One." } });
  const res = await Promise.all([
    ["Git in 15 minutes", "VIDEO", "https://www.youtube.com/results?search_query=git+in+15+minutes", "Tools"],
    ["SQL joins visual guide", "LINK", "https://en.wikipedia.org/wiki/Join_(SQL)", "Databases"],
    ["How the web works", "LINK", "https://developer.mozilla.org/en-US/docs/Learn/Getting_started_with_the_web/How_the_Web_works", "Web"],
    ["Big-O cheat sheet", "REFERENCE", "https://en.wikipedia.org/wiki/Big_O_notation", "Algorithms"],
    ["Prompting fundamentals", "LINK", "https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview", "AI"],
    ["Practice: FizzBuzz in 3 languages", "EXERCISE", null, "Practice"],
  ].map(([title, kind, url, topic], i) => prisma.learningResource.create({ data: { title: title!, kind: kind!, url, topic, pathwayId: path.id, order: i, description: kind === "EXERCISE" ? "Write FizzBuzz in Python, Java and JavaScript. Compare the three." : undefined } })));
  for (const c of active) for (const r of res) if (rnd() < c.engagement * 0.5) {
    await prisma.resourceCompletion.create({ data: { resourceId: r.id, userId: c.id, completedAt: day(-int(0, 30)) } });
    addXp(c.id, c.houseId, 5, `Learned: ${r.title}`, "LEARNING", `learn:${r.id}:${c.id}`, day(-int(0, 30)), r.id);
  }

  // ── Rewards ──
  const rewards = [
    ["Neon Circuit profile theme", "THEME", 60, null, false, 0], ["Aurora profile theme", "THEME", 90, null, false, 0], ["Crown accessory 👑", "AVATAR", 40, null, false, 0],
    ["Headphones accessory 🎧", "AVATAR", 30, null, false, 0], ["Genesis collectible card", "COLLECTIBLE", 120, 100, false, 0], ["Early-bird event seat", "PRIVILEGE", 80, 30, true, 0],
    ["HexaVerse sticker pack", "GOODIE", 150, 120, true, 120], ["Segue hoodie", "GOODIE", 600, 25, true, 1400], ["Coffee voucher", "VOUCHER", 250, 50, true, 250], ["Secret badge: Night Owl", "BADGE", 45, null, false, 0],
  ] as const;
  const rewardIds: string[] = [];
  for (const [name, category, cost, quantity, requiresApproval, unitValue] of rewards) {
    const r = await prisma.reward.create({ data: { name, category, cost, quantity, requiresApproval, unitValue, description: category === "GOODIE" || category === "VOUCHER" ? "Physical reward — fulfilment is approved by the Segue engagement team." : "Digital item, applied instantly to your profile.", perUserLimit: 1 } });
    rewardIds.push(r.id);
  }

  // ── Write ledgers and cached totals ──
  await prisma.xpTransaction.createMany({ data: xpRows, skipDuplicates: true });
  const balances = new Map<string, number>();
  const coinData: Prisma.CoinTransactionCreateManyInput[] = [];
  for (const c of coinRows.sort((a, b) => a.at.getTime() - b.at.getTime())) {
    const bal = (balances.get(c.userId) ?? 0) + c.amount;
    balances.set(c.userId, bal);
    coinData.push({ userId: c.userId, amount: c.amount, balanceAfter: bal, reason: c.reason, sourceType: c.sourceType, idempotencyKey: c.key, createdAt: c.at });
  }
  await prisma.coinTransaction.createMany({ data: coinData, skipDuplicates: true });
  const xpTotals = await prisma.xpTransaction.groupBy({ by: ["userId"], _sum: { amount: true } });
  const seasonTotals = await prisma.xpTransaction.groupBy({ by: ["userId"], where: { seasonId: season.id }, _sum: { amount: true } });
  for (const t of xpTotals) await prisma.candidateProfile.update({ where: { userId: t.userId }, data: { xp: t._sum.amount ?? 0, houseContribution: t._sum.amount ?? 0, coins: balances.get(t.userId) ?? 0 } });
  const tiers = [50, 150, 300, 500, 800, 1200];
  await prisma.seasonProgress.createMany({ data: seasonTotals.map((s) => ({ seasonId: season.id, userId: s.userId, points: s._sum.amount ?? 0, tier: tiers.filter((t) => (s._sum.amount ?? 0) >= t).length })) });
  await prisma.engagementEvent.createMany({ data: events });

  // a couple of redemptions
  for (const c of active.slice(3, 15)) {
    const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: c.id } });
    const rid = rewardIds[c.id.charCodeAt(c.id.length - 1) % 4];
    const r = await prisma.reward.findUniqueOrThrow({ where: { id: rid } });
    if (p.coins < r.cost) continue;
    const red = await prisma.redemption.create({ data: { rewardId: rid, userId: c.id, cost: r.cost, status: "FULFILLED", fulfilledAt: day(-2) } });
    await prisma.coinTransaction.create({ data: { userId: c.id, amount: -r.cost, balanceAfter: p.coins - r.cost, reason: `Redeemed ${r.name}`, sourceType: "REDEMPTION", sourceId: red.id, idempotencyKey: `redeem:${red.id}` } });
    await prisma.candidateProfile.update({ where: { userId: c.id }, data: { coins: p.coins - r.cost, ownedItems: { push: rid } } });
    await prisma.reward.update({ where: { id: rid }, data: { redeemedCount: { increment: 1 } } });
  }
  const goodie = await prisma.reward.findFirstOrThrow({ where: { name: "HexaVerse sticker pack" } });
  for (const c of active.slice(40, 44)) await prisma.redemption.create({ data: { rewardId: goodie.id, userId: c.id, cost: goodie.cost, status: "PENDING" } });

  // achievements for activated users
  const owned: Prisma.CandidateAchievementCreateManyInput[] = [];
  for (const c of active) {
    owned.push({ userId: c.id, achievementId: ach.first_mission, awardedAt: day(-25) });
    const p = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: c.id } });
    if (p.xp >= 500) owned.push({ userId: c.id, achievementId: ach.xp_500 });
    if ((await prisma.resourceCompletion.count({ where: { userId: c.id } })) >= 3) owned.push({ userId: c.id, achievementId: ach.learner });
    const att = await prisma.registration.count({ where: { userId: c.id, attendedAt: { not: null } } });
    if (att >= 5) owned.push({ userId: c.id, achievementId: ach.event_explorer });
  }
  await prisma.candidateAchievement.createMany({ data: owned, skipDuplicates: true });
  log("ledgers");

  // ── Community ──
  const general = await prisma.community.create({ data: { slug: "general", name: "HexaVerse Lounge", kind: "GENERAL", description: "Say hi, share wins and ask anything about Segue life." } });
  for (const b of batches) await prisma.community.create({ data: { slug: `batch-${b.id}`, name: b.name, kind: "BATCH", refId: b.id, description: `Everyone in ${b.name}.` } });
  for (const c of colleges) await prisma.community.create({ data: { slug: `college-${c.id}`, name: c.name, kind: "COLLEGE", refId: c.id } });
  for (const h of houses) await prisma.community.create({ data: { slug: `house-${h.id}`, name: `House ${h.name}`, kind: "HOUSE", refId: h.id, description: h.motto } });
  const ai = await prisma.community.create({ data: { slug: "interest-ai", name: "AI & Prompting", kind: "INTEREST", description: "Share prompts, tools and experiments." } });
  await prisma.community.create({ data: { slug: "interest-gaming", name: "Gamers' Guild", kind: "INTEREST", description: "Find squads for Arena games and tournaments." } });
  const t1 = await prisma.thread.create({ data: { communityId: general.id, authorId: engAdmin.id, kind: "ANNOUNCEMENT", title: "Welcome to the Lounge 👋", body: "This is your space to meet the people you'll be joining with. Introduce yourself: name, college, and one thing you're curious about. Please read the community guidelines — and never post phone numbers or emails here.", pinned: true } });
  for (const c of active.slice(1, 12)) await prisma.post.create({ data: { threadId: t1.id, authorId: c.id, body: pick(["Hi all! Excited to be here 🚀", "Hello from Chennai! Curious about cloud.", "Hey everyone — looking for designathon teammates.", "Can't wait for the house quiz 🔥", "Hi! Data engineering track here."]), mentions: [] } });
  const poll = await prisma.thread.create({ data: { communityId: general.id, authorId: active[2].id, kind: "POLL", title: "What should the next workshop be?", body: "Vote below!", poll: { options: ["System design basics", "Interview-free resume tips", "Intro to Docker", "Prompt engineering II"] } } });
  for (const c of active.slice(5, 45)) await prisma.pollVote.create({ data: { threadId: poll.id, userId: c.id, option: int(0, 3) } });
  await prisma.thread.create({ data: { communityId: general.id, authorId: active[6].id, kind: "RECRUIT", title: "Designathon: need a designer!", body: "We're two Python devs looking for someone who enjoys UI. DM via team code once you register 🙂" } });
  await prisma.thread.create({ data: { communityId: ai.id, authorId: active[8].id, title: "Best free tools for practising prompting?", body: "Share what you use!" } });
  const spam = await prisma.thread.create({ data: { communityId: general.id, authorId: active[30].id, title: "Cheap followers here", body: "Visit my page for cheap followers" } });
  await prisma.moderationReport.create({ data: { reporterId: active[4].id, targetType: "THREAD", targetId: spam.id, reason: "Spam / promotion" } });
  for (const c of active.slice(0, 60)) await prisma.squadProfile.create({ data: { userId: c.id, interests: [pick(["AI", "Web", "Data", "Cloud", "Design"]), pick(["Gaming", "Music", "Sports", "Reading"])], games: [pick(["Trivia Clash", "Cipher Squad", "HexaBattlegrounds"])], skills: [pick(["Python", "Java", "JavaScript", "SQL", "Figma", "React"])], availability: pick(["Weekday evenings", "Weekends", "Anytime"]), lookingForTeam: rnd() < 0.8 } });

  // ── Communication history ──
  const ann = await prisma.announcement.create({ data: { title: "Welcome to HexaVerse!", body: "Your pre-onboarding journey starts now. Complete your welcome mission to earn your first badge.", category: "RECREATIONAL", channels: ["IN_APP", "EMAIL"], status: "SENT", sentAt: day(-30), recipientCount: active.length, createdById: engAdmin.id } });
  await prisma.announcementReceipt.createMany({ data: active.map((c) => ({ announcementId: ann.id, userId: c.id, deliveredAt: day(-30), readAt: rnd() < 0.7 ? day(-29) : null })) });
  await prisma.announcement.create({ data: { title: "Document checklist for onboarding", body: "Please keep your graduation certificate and ID proof ready. The onboarding team will share the official schedule by email.", category: "OFFICIAL", channels: ["IN_APP", "EMAIL"], status: "SCHEDULED", scheduledAt: day(2, 10), createdById: superAdmin.id } });
  await prisma.emailLog.createMany({ data: candidates.slice(0, 200).map((c, i) => ({ to: `candidate${i}@segue.example`, userId: c.id, subject: "Welcome to HexaVerse — activate your account", body: "(demo)", templateKey: "activation", status: i % 23 === 0 ? "FAILED" : "OUTBOX", error: i % 23 === 0 ? "Mailbox unavailable (demo)" : null, createdAt: day(-35), sentAt: day(-35) })) });
  await prisma.notification.createMany({ data: [
    { userId: demoCand.id, kind: "ACTIVITY", title: "Friday Tech Showdown is live now!", link: `/app/activities/${liveNow.id}` },
    { userId: demoCand.id, kind: "MISSION", title: "⚡ Surprise drop: Speed decode", body: "First 25 only", link: "/app/missions" },
    { userId: demoCand.id, kind: "ACHIEVEMENT", title: "Achievement unlocked: First Mission", link: "/app/profile" },
  ] });

  // ── Budgets ──
  const b1 = await prisma.budget.create({ data: { name: "Q4 engagement events", category: "EVENTS", amount: 150000, startDate: day(-40), endDate: day(60) } });
  await prisma.budget.create({ data: { name: "Rewards & goodies", category: "GOODIES", amount: 80000 } });
  await prisma.expense.createMany({ data: [
    { budgetId: b1.id, activityId: welcomeWebinar.id, description: "Kick-off speaker kit", amount: 12000 },
    { budgetId: b1.id, activityId: codeSprint.id, description: "Winner prizes", amount: 9000 },
    { budgetId: b1.id, activityId: pastQuiz.id, description: "Quiz platform add-ons", amount: 4500 },
  ] });

  await prisma.platformConfig.upsert({ where: { key: "demo" }, create: { key: "demo", value: { seededAt: new Date().toISOString() } }, update: { value: { seededAt: new Date().toISOString() } } });
  log("done");
  return { candidates: candidates.length, demoCandidateId: demoCand.id, superAdminId: superAdmin.id };
}

/** Removes ALL data. Only used for the demo reset. */
export async function wipeAll(prisma: PrismaClient) {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}
