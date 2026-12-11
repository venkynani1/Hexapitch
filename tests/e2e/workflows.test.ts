/**
 * End-to-end workflows A–G from the specification, run over HTTP against a live server
 * (see docs/TESTING.md). The test process reads the same database only to fetch
 * activation tokens from the email outbox, exactly as a candidate would from their inbox.
 */
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { Client, signedSdk, sleep, uid } from "./client";

const run = uid();
afterAll(() => prisma.$disconnect());

async function activationLink(email: string) {
  const log = await prisma.emailLog.findFirst({ where: { to: email, templateKey: "activation" }, orderBy: { createdAt: "desc" } });
  const m = log?.body.match(/token=([\w-]+)/);
  if (!m) throw new Error(`No activation email for ${email}`);
  return m[1];
}

async function newCandidate(admin: Client, label: string) {
  const email = `${label}.${run}@e2e.test`;
  const csv = `Candidate name,Email address,Segue batch\n${label} ${run},${email},E2E Batch\n`;
  const fd = new FormData();
  fd.append("file", new Blob([csv], { type: "text/csv" }), "one.csv");
  const up = await admin.req<{ jobId: string; mapping: Record<string, string> }>("POST", "/api/admin/import", fd);
  await admin.post(`/api/admin/import/${up.data.jobId}/commit`, { mapping: up.data.mapping, sendInvites: true });
  const c = new Client();
  await c.post("/api/auth/activate", { token: await activationLink(email), password: "Segue@2026!x", consent: true });
  await c.post("/api/me/welcome", { displayName: `${label}${run}`.slice(0, 20), avatar: { emoji: "🦊", color: "#7c3aed" } });
  const u = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { client: c, email, id: u.id };
}

describe("Workflow A — candidate onboarding", () => {
  it("uploads Excel, validates, creates accounts, invites, activates and lands on the dashboard", async () => {
    const admin = await new Client().demo("SUPER_ADMIN");
    const good = `a1.${run}@e2e.test`, good2 = `a2.${run}@e2e.test`;
    const csv = ["Full Name,E-mail,Candidate ID,College,Segue batch,Track", `Asha ${run},${good},E2E-${run}-1,E2E College,E2E Batch,Java Full Stack`, `Bala ${run},${good2},E2E-${run}-2,E2E College,E2E Batch,Java Full Stack`, `Dup ${run},${good},,,,`, `NoEmail ${run},,,,,`, `Bad ${run},not-an-email,,,,`].join("\n");
    const fd = new FormData();
    fd.append("file", new Blob([csv], { type: "text/csv" }), "candidates.csv");
    const up = await admin.req<{ jobId: string; headers: string[]; mapping: Record<string, string>; totalRows: number }>("POST", "/api/admin/import", fd);
    expect(up.status).toBe(200);
    expect(up.data.totalRows).toBe(5);
    expect(up.data.mapping).toMatchObject({ name: "Full Name", email: "E-mail", candidateCode: "Candidate ID" });

    const v = await admin.post<{ rows: { action: string; errors: string[] }[]; summary: { create: number; invalid: number } }>(`/api/admin/import/${up.data.jobId}/validate`, { mapping: up.data.mapping });
    expect(v.data.summary.create).toBe(2);
    expect(v.data.summary.invalid).toBe(3);
    expect(v.data.rows[2].errors.join()).toMatch(/Duplicate/);

    // Fix the bad email inline, then commit
    const edits = { 4: { email: `fixed.${run}@e2e.test` } };
    const v2 = await admin.post<{ summary: { create: number } }>(`/api/admin/import/${up.data.jobId}/validate`, { mapping: up.data.mapping, edits });
    expect(v2.data.summary.create).toBe(3);
    const commit = await admin.post<{ created: number; failed: number; outcome: { email: string; detail: string }[] }>(`/api/admin/import/${up.data.jobId}/commit`, { mapping: up.data.mapping, edits, sendInvites: true });
    expect(commit.data.created).toBe(3);
    expect(commit.data.failed).toBe(2);
    expect(commit.data.outcome.find((o) => o.email === good)?.detail).toMatch(/Invitation (outbox|sent)/);

    // Re-upload updates instead of duplicating
    const fd2 = new FormData();
    fd2.append("file", new Blob([`Name,Email,Location\nAsha Renamed ${run},${good},Pune\n`], { type: "text/csv" }), "again.csv");
    const up2 = await admin.req<{ jobId: string; mapping: Record<string, string> }>("POST", "/api/admin/import", fd2);
    const c2 = await admin.post<{ created: number; updated: number }>(`/api/admin/import/${up2.data.jobId}/commit`, { mapping: up2.data.mapping, sendInvites: true });
    expect(c2.data).toMatchObject({ created: 0, updated: 1 });
    expect(await prisma.user.count({ where: { email: good } })).toBe(1);

    const report = await admin.get(`/api/admin/import/${up.data.jobId}/report`);
    expect(report.status).toBe(200);

    // Candidate activates
    const cand = new Client();
    const blocked = await cand.login(good, "whatever");
    expect(blocked.status).toBe(401);
    const token = await activationLink(good);
    const weak = await cand.post("/api/auth/activate", { token, password: "short", consent: true });
    expect(weak.status).toBe(400);
    const act = await cand.post<{ redirect: string }>("/api/auth/activate", { token, password: "Segue@2026!x", consent: true });
    expect(act.status).toBe(200);
    expect(act.data.redirect).toBe("/app/welcome");
    const reuse = await new Client().post("/api/auth/activate", { token, password: "Segue@2026!y", consent: true });
    expect(reuse.status).toBe(400);

    // Welcome journey → dashboard
    const dash0 = await cand.get("/app");
    expect([307, 308]).toContain(dash0.status);
    const w = await cand.post("/api/me/welcome", { displayName: `asha${run}`, avatar: { emoji: "🦊", color: "#7c3aed" } });
    expect(w.status).toBe(200);
    expect((await cand.get("/app")).status).toBe(200);
    const p = await prisma.candidateProfile.findFirstOrThrow({ where: { user: { email: good } } });
    expect(p.onboardingStatus).toBe("ACCOUNT_ACTIVATED");
    expect(p.xp).toBeGreaterThanOrEqual(50);
    expect(p.houseId).not.toBeNull();
    expect(await prisma.candidateAchievement.count({ where: { userId: p.userId, achievement: { key: "first_mission" } } })).toBe(1);

    // Signing in again works
    expect((await new Client().login(good, "Segue@2026!x")).status).toBe(200);
  });
});

describe("Workflow B — live quiz", () => {
  it("creates, registers, hosts, scores, ranks and rewards", async () => {
    const admin = await new Client().demo("ENGAGEMENT_ADMIN");
    const host = await new Client().demo("EVENT_HOST");
    const hostUser = await prisma.user.findUniqueOrThrow({ where: { email: "host@hexaverse.demo" } });
    const qs = await prisma.question.findMany({ where: { type: "SINGLE" }, take: 2 });
    const quiz = await admin.post<{ id: string }>("/api/admin/quizzes", { title: `E2E quiz ${run}`, mode: "CLASSIC", settings: { randomizeQuestions: false, randomizeOptions: false, speedBonus: true, showExplanations: true, lives: 3 }, questionIds: qs.map((q) => q.id) });
    expect(quiz.status).toBe(200);
    const act = await admin.post<{ id: string }>("/api/admin/activities", { type: "LIVE_QUIZ", title: `E2E live quiz ${run}`, description: "End-to-end live quiz test", quizId: quiz.data.id, hostIds: [hostUser.id], participationXp: 20, winnerXp: 50, winnersCount: 1 });
    expect(act.status).toBe(200);
    expect((await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "REGISTRATION_OPEN" })).status).toBe(200);

    const a = await newCandidate(admin, "quiza");
    const b = await newCandidate(admin, "quizb");
    expect((await a.client.post(`/api/activities/${act.data.id}/register`)).status).toBe(200);
    expect((await b.client.post(`/api/activities/${act.data.id}/register`)).status).toBe(200);

    const session = await host.post<{ id: string; joinCode: string }>(`/api/admin/activities/${act.data.id}/quiz-session`);
    expect(session.status).toBe(200);
    expect((await a.client.post("/api/quiz/join", { code: session.data.joinCode })).status).toBe(200);
    expect((await b.client.post("/api/quiz/join", { code: session.data.joinCode })).status).toBe(200);
    const outsider = await newCandidate(admin, "quizc");
    expect((await outsider.client.post("/api/quiz/join", { code: session.data.joinCode })).status).toBe(403);

    expect((await host.post(`/api/admin/quiz-sessions/${session.data.id}/action`, { action: "start" })).status).toBe(200);
    for (let i = 0; i < qs.length; i++) {
      const st = await a.client.get<{ status: string; question: { id: string; options: { i: number }[] }; correctAnswer: unknown }>(`/api/quiz/sessions/${session.data.id}/state`);
      expect(st.data.status).toBe("QUESTION");
      expect(st.data.correctAnswer).toBeNull(); // never leaked during the question
      const q = qs.find((x) => x.id === st.data.question.id)!;
      const right = (q.answer as number[])[0];
      expect((await a.client.post(`/api/quiz/sessions/${session.data.id}/answer`, { questionId: q.id, answer: [right] })).status).toBe(200);
      expect((await a.client.post(`/api/quiz/sessions/${session.data.id}/answer`, { questionId: q.id, answer: [right] })).status).toBe(409);
      expect((await b.client.post(`/api/quiz/sessions/${session.data.id}/answer`, { questionId: q.id, answer: [(right + 1) % 4] })).status).toBe(200);
      await host.post(`/api/admin/quiz-sessions/${session.data.id}/action`, { action: "reveal" });
      const rev = await b.client.get<{ correctAnswer: number[]; me: { lastCorrect: boolean } }>(`/api/quiz/sessions/${session.data.id}/state`);
      expect(rev.data.correctAnswer).toEqual([right]);
      expect(rev.data.me.lastCorrect).toBe(false);
      await host.post(`/api/admin/quiz-sessions/${session.data.id}/action`, { action: "leaderboard" });
      await host.post(`/api/admin/quiz-sessions/${session.data.id}/action`, { action: "next" });
    }
    const end = await host.get<{ status: string; leaderboard: { nickname: string; score: number }[] }>(`/api/quiz/sessions/${session.data.id}/state?view=host`);
    expect(end.data.status).toBe("ENDED");
    expect(end.data.leaderboard[0].nickname).toBe(`quiza${run}`.slice(0, 20));
    expect(end.data.leaderboard[0].score).toBeGreaterThan(0);

    const actRow = await prisma.activity.findUniqueOrThrow({ where: { id: act.data.id } });
    expect(actRow.status).toBe("COMPLETED");
    expect((await host.post(`/api/admin/activities/${act.data.id}/status`, { to: "RESULTS_PUBLISHED" })).status).toBe(403); // hosts can't publish
    expect((await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "RESULTS_PUBLISHED" })).status).toBe(200);
    const regA = await prisma.registration.findUniqueOrThrow({ where: { activityId_userId: { activityId: act.data.id, userId: a.id } } });
    expect(regA.rank).toBe(1);
    expect(await prisma.xpTransaction.count({ where: { userId: a.id, idempotencyKey: `xp:act:${act.data.id}:win:${a.id}` } })).toBe(1);
    expect(await prisma.xpTransaction.count({ where: { userId: b.id, idempotencyKey: `xp:act:${act.data.id}:win:${b.id}` } })).toBe(0);
    expect(await prisma.xpTransaction.count({ where: { userId: b.id, idempotencyKey: `xp:act:${act.data.id}:part:${b.id}` } })).toBe(1);
  });
});

describe("Workflow C — external game integration", () => {
  it("registers a game, launches with a token, accepts a signed result once and issues rewards", async () => {
    const admin = await new Client().demo("SUPER_ADMIN");
    const g = await admin.post<{ id: string; slug: string; webhookSecret: string }>("/api/admin/crud/game", { name: `E2E Arena ${run}`, category: "Strategy", integrationMode: "INTEGRATED", url: "https://game.example.com/play", description: "E2E integrated game", minPlayers: 1, maxPlayers: 10, xpPerPlay: 30, coinsPerPlay: 4, dailyRewardCap: 3, maxScore: 5000, higherIsBetter: true, active: true });
    expect(g.status).toBe(200);
    const game = await prisma.game.findUniqueOrThrow({ where: { id: g.data.id } });
    expect(game.webhookSecret).toMatch(/^hvsk_/);
    const act = await admin.post<{ id: string }>("/api/admin/activities", { type: "MULTIPLAYER_GAME", title: `E2E game event ${run}`, description: "Game event for e2e", gameId: game.id });
    await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "REGISTRATION_OPEN" });
    const cand = await newCandidate(admin, "gamer");
    expect((await cand.client.post(`/api/activities/${act.data.id}/register`)).status).toBe(200);

    const launch = await cand.client.post<{ url: string; token: string }>(`/api/games/${game.slug}/launch`, { activityId: act.data.id });
    expect(launch.status).toBe(200);
    const token = new URL(launch.data.url).searchParams.get("hv_token")!;
    expect(token).toBeTruthy();

    // Bad signature / stale timestamp are rejected
    expect((await signedSdk("session", game.slug, "wrong-secret", { launchToken: token })).status).toBe(401);
    expect((await signedSdk("session", game.slug, game.webhookSecret!, { launchToken: token }, { ts: Date.now() - 10 * 60_000 })).status).toBe(401);

    const ex = await signedSdk("session", game.slug, game.webhookSecret!, { launchToken: token });
    expect(ex.status).toBe(200);
    expect(ex.data.player.displayName).toBe(`gamer${run}`.slice(0, 20));
    expect(JSON.stringify(ex.data)).not.toContain("@e2e.test"); // no email leaves HexaVerse
    expect((await signedSdk("session", game.slug, game.webhookSecret!, { launchToken: token })).status).toBe(401); // single use

    const res1 = await signedSdk("results", game.slug, game.webhookSecret!, { playerRef: ex.data.playerRef, externalId: `m1-${run}`, score: 1234 });
    expect(res1.status).toBe(200);
    expect(res1.data.results[0]).toMatchObject({ duplicate: false, xp: 30 });
    const replay = await fetch(`${process.env.E2E_BASE_URL ?? "http://localhost:3100"}/api/sdk/v1/results`, { method: "POST" }).then((r) => r.status);
    expect(replay).toBe(401);
    const sameNonce = await signedSdk("results", game.slug, game.webhookSecret!, { playerRef: ex.data.playerRef, externalId: `m1-${run}`, score: 1234 }, { nonce: res1.nonce });
    expect(sameNonce.status).toBe(401);
    const dup = await signedSdk("results", game.slug, game.webhookSecret!, { playerRef: ex.data.playerRef, externalId: `m1-${run}`, score: 1234 });
    expect(dup.data.results[0].duplicate).toBe(true);
    const tooHigh = await signedSdk("results", game.slug, game.webhookSecret!, { playerRef: ex.data.playerRef, externalId: `m2-${run}`, score: 999999 });
    expect(tooHigh.status).toBe(400);

    expect(await prisma.gameResult.count({ where: { gameId: game.id, userId: cand.id } })).toBe(1);
    const reg = await prisma.registration.findUniqueOrThrow({ where: { activityId_userId: { activityId: act.data.id, userId: cand.id } } });
    expect(reg.attendedAt).not.toBeNull();
    expect(reg.score).toBe(1234);

    // Mode 1 manual import
    const manual = await admin.post<{ email: string; ok: boolean }[]>(`/api/admin/activities/${act.data.id}/game-results`, { rows: [{ email: cand.email, score: 2000 }, { email: "nobody@nowhere.test", score: 1 }] });
    expect(manual.data.filter((r) => r.ok)).toHaveLength(1);
  });
});

describe("Workflow D — innovation competition", () => {
  it("collects submissions, enforces evaluator assignment, consolidates and publishes", async () => {
    const admin = await new Client().demo("SUPER_ADMIN");
    const evaluator = await new Client().demo("EVALUATOR");
    const ev = await prisma.user.findUniqueOrThrow({ where: { email: "evaluator@hexaverse.demo" } });
    const rubric = await prisma.rubric.findFirstOrThrow({ where: { name: { contains: "Innovation" } } });
    const act = await admin.post<{ id: string }>("/api/admin/activities", { type: "INNOVATION_PITCH", title: `E2E pitch ${run}`, description: "Pitch competition e2e", rubricId: rubric.id, evaluatorIds: [ev.id], scoringMode: "MANUAL", winnersCount: 1, certificateEnabled: true, endAt: new Date(Date.now() + 86400_000).toISOString() });
    await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "REGISTRATION_OPEN" });
    const p1 = await newCandidate(admin, "pitch1");
    const p2 = await newCandidate(admin, "pitch2");
    for (const p of [p1, p2]) await p.client.post(`/api/activities/${act.data.id}/register`);
    expect((await p1.client.post(`/api/activities/${act.data.id}/submission`, { title: "Idea one", text: "Our idea", links: [{ kind: "GITHUB", url: "https://github.com/example/one" }] })).status).toBe(200);
    expect((await p2.client.post(`/api/activities/${act.data.id}/submission`, { title: "Idea two", links: [{ kind: "VIDEO", url: "https://video.example.com/2" }] })).status).toBe(200);
    expect((await p1.client.post(`/api/activities/${act.data.id}/submission`, { title: "Idea one v2", text: "Better", links: [] })).status).toBe(200); // editable before review
    const subs = await prisma.submission.findMany({ where: { activityId: act.data.id } });
    const s1 = subs.find((s) => s.userId === p1.id)!, s2 = subs.find((s) => s.userId === p2.id)!;

    expect((await p1.client.post(`/api/admin/evaluations/${s2.id}`, { scores: { innovation: 10 }, submit: true })).status).toBe(403);
    const other = await prisma.submission.findFirstOrThrow({ where: { activity: { staff: { none: { userId: ev.id } } } } }).catch(() => null);
    if (other) expect((await evaluator.post(`/api/admin/evaluations/${other.id}`, { scores: { innovation: 1 }, submit: false })).status).toBe(403);

    const full = (n: number) => ({ innovation: n, technical: n, business: n, presentation: n, problem: n });
    expect((await evaluator.post(`/api/admin/evaluations/${s1.id}`, { scores: { innovation: 11 }, submit: false })).status).toBe(400);
    expect((await evaluator.post(`/api/admin/evaluations/${s1.id}`, { scores: full(9), feedback: "Great", submit: true })).status).toBe(200);
    expect((await evaluator.post(`/api/admin/evaluations/${s1.id}`, { scores: full(1), submit: true })).status).toBe(409);
    expect((await evaluator.post(`/api/admin/evaluations/${s2.id}`, { scores: full(6), submit: true })).status).toBe(200);
    expect((await p1.client.post(`/api/activities/${act.data.id}/submission`, { title: "too late", text: "x", links: [] })).status).toBe(409);

    expect((await evaluator.post(`/api/admin/evaluations/consolidate/${act.data.id}`)).status).toBe(403);
    const cons = await admin.post<{ scored: number }>(`/api/admin/evaluations/consolidate/${act.data.id}`);
    expect(cons.data.scored).toBe(2);
    await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "LIVE" });
    await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "COMPLETED" });
    expect((await admin.post(`/api/admin/activities/${act.data.id}/status`, { to: "RESULTS_PUBLISHED" })).status).toBe(200);
    const r1 = await prisma.registration.findUniqueOrThrow({ where: { activityId_userId: { activityId: act.data.id, userId: p1.id } } });
    expect(r1.rank).toBe(1);
    expect(r1.score).toBe(90);
    expect(await prisma.certificate.count({ where: { activityId: act.data.id } })).toBe(2);
    expect(await prisma.certificate.count({ where: { activityId: act.data.id, userId: p1.id, kind: "WINNER" } })).toBe(1);
  });
});

describe("Workflow E — reward redemption", () => {
  it("spends coins, updates inventory, requires approval, refunds on rejection", async () => {
    const admin = await new Client().demo("SUPER_ADMIN");
    const cand = await newCandidate(admin, "shopper"); // welcome gives 25 coins
    const goodie = await admin.post<{ id: string }>("/api/admin/crud/reward", { name: `E2E mug ${run}`, description: "Mug", category: "GOODIE", cost: 20, quantity: 2, perUserLimit: 1, requiresApproval: true, unitValue: 300, active: true });
    expect(goodie.status).toBe(200);
    expect((await admin.post("/api/admin/crud/reward", { name: "bad", description: "bad goodie", category: "GOODIE", cost: 5, requiresApproval: false, active: true })).status).toBe(400);
    const before = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: cand.id } });
    const red = await cand.client.post<{ id: string; status: string }>(`/api/rewards/${goodie.data.id}/redeem`);
    expect(red.status).toBe(200);
    expect(red.data.status).toBe("PENDING");
    expect((await cand.client.post(`/api/rewards/${goodie.data.id}/redeem`)).status).toBe(409); // per-user limit
    const after = await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: cand.id } });
    expect(after.coins).toBe(before.coins - 20);
    expect((await prisma.reward.findUniqueOrThrow({ where: { id: goodie.data.id } })).redeemedCount).toBe(1);

    expect((await cand.client.post(`/api/admin/redemptions/${red.data.id}`, { decision: "APPROVE" })).status).toBe(403);
    expect((await admin.post(`/api/admin/redemptions/${red.data.id}`, { decision: "APPROVE" })).status).toBe(200);
    expect((await admin.post(`/api/admin/redemptions/${red.data.id}`, { decision: "FULFIL" })).status).toBe(200);
    expect((await prisma.redemption.findUniqueOrThrow({ where: { id: red.data.id } })).status).toBe("FULFILLED");
    expect(await prisma.coinTransaction.count({ where: { idempotencyKey: `redeem:${red.data.id}` } })).toBe(1);

    // Rejection refunds
    const pricey = await admin.post<{ id: string }>("/api/admin/crud/reward", { name: `E2E sticker ${run}`, description: "Sticker", category: "VOUCHER", cost: 5, requiresApproval: true, perUserLimit: 1, active: true });
    const r2 = await cand.client.post<{ id: string }>(`/api/rewards/${pricey.data.id}/redeem`);
    const mid = (await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: cand.id } })).coins;
    await admin.post(`/api/admin/redemptions/${r2.data.id}`, { decision: "REJECT", note: "Out of season" });
    expect((await prisma.candidateProfile.findUniqueOrThrow({ where: { userId: cand.id } })).coins).toBe(mid + 5);
    // Not enough coins
    const huge = await admin.post<{ id: string }>("/api/admin/crud/reward", { name: `E2E car ${run}`, description: "no", category: "COLLECTIBLE", cost: 100000, active: true });
    expect((await cand.client.post(`/api/rewards/${huge.data.id}/redeem`)).status).toBe(409);
  });
});

describe("Workflow F — engagement campaign", () => {
  it("targets inactive candidates, delivers, tracks reads and reflects their return", async () => {
    const admin = await new Client().demo("ENGAGEMENT_ADMIN");
    const cand = await newCandidate(admin, "sleepy");
    await prisma.user.update({ where: { id: cand.id }, data: { lastActiveAt: new Date(Date.now() - 40 * 86400_000) } });
    const prev = await admin.post<{ recipients: number }>("/api/admin/announcements/preview", { audience: { segment: "INACTIVE" } });
    expect(prev.data.recipients).toBeGreaterThan(0);
    const ann = await admin.post<{ id: string; status: string; recipientCount: number }>("/api/admin/announcements", { title: `We miss you ${run}`, body: "New missions just dropped — come take a look!", category: "RECREATIONAL", channels: ["IN_APP", "EMAIL"], audience: { segment: "INACTIVE" }, sendNow: true });
    expect(ann.status).toBe(200);
    expect(ann.data.status).toBe("SENT");
    expect(ann.data.recipientCount).toBe(prev.data.recipients);
    expect(await prisma.announcementReceipt.count({ where: { announcementId: ann.data.id, userId: cand.id } })).toBe(1);
    expect(await prisma.emailLog.count({ where: { announcementId: ann.data.id, userId: cand.id } })).toBe(1);
    // Official comms require the extra permission
    expect((await admin.post("/api/admin/announcements", { title: "Official note", body: "Bring your documents", category: "OFFICIAL", channels: ["IN_APP"], audience: {}, sendNow: true })).status).toBe(403);
    // Scheduled announcements are sent by the cron job
    const sched = await admin.post<{ id: string; status: string }>("/api/admin/announcements", { title: `Later ${run}`, body: "Scheduled message body", category: "RECREATIONAL", channels: ["IN_APP"], audience: { userIds: [cand.id] }, scheduledAt: new Date(Date.now() + 2000).toISOString() });
    expect(sched.data.status).toBe("SCHEDULED");
    await sleep(2500);
    const cron = await fetch(`${process.env.E2E_BASE_URL ?? "http://localhost:3100"}/api/cron`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? "e2e-cron"}` } });
    expect(cron.status).toBe(200);
    expect((await prisma.announcement.findUniqueOrThrow({ where: { id: sched.data.id } })).status).toBe("SENT");
    // Candidate returns and reads it
    expect((await cand.client.login(cand.email, "Segue@2026!x")).status).toBe(200);
    expect((await cand.client.post("/api/me/notifications", { all: true, announcementId: ann.data.id })).status).toBe(200);
    const receipt = await prisma.announcementReceipt.findUniqueOrThrow({ where: { announcementId_userId: { announcementId: ann.data.id, userId: cand.id } } });
    expect(receipt.readAt).not.toBeNull();
    const after = await admin.post<{ recipients: number }>("/api/admin/announcements/preview", { audience: { segment: "INACTIVE", userIds: [cand.id] } });
    expect(after.data.recipients).toBe(0);
  });
});

describe("Workflow G — permissions", () => {
  it("blocks candidates from admin APIs, hosts from unrelated events and evaluators from unassigned work", async () => {
    const anon = new Client();
    expect((await anon.get("/api/admin/search?q=ab")).status).toBe(401);
    expect((await anon.get("/admin")).status).toBe(307);
    const cand = await new Client().demo("CANDIDATE");
    for (const [m, p, b] of [["GET", "/api/admin/search?q=ab"], ["POST", "/api/admin/crud/house", { name: "Hack", color: "#000000" }], ["POST", "/api/admin/candidates/bulk", { ids: ["x"], action: "deactivate" }], ["GET", "/api/admin/candidates/export"], ["POST", "/api/admin/permissions", { matrix: {} }], ["POST", "/api/admin/demo-reset"]] as const) {
      expect((await cand.req(m, p, b)).status, `${m} ${p}`).toBe(403);
    }
    const host = await new Client().demo("EVENT_HOST");
    const unrelated = await prisma.activity.findFirstOrThrow({ where: { isTemplate: false, status: "REGISTRATION_OPEN", staff: { none: { user: { email: "host@hexaverse.demo" } } } } });
    expect((await host.post(`/api/admin/activities/${unrelated.id}/status`, { to: "LIVE" })).status).toBe(403);
    expect((await host.post(`/api/admin/activities/${unrelated.id}/attendance`, { userIds: ["x"], attended: true })).status).toBe(403);
    expect((await host.get(`/api/admin/activities/${unrelated.id}/export`)).status).toBe(403);
    expect((await host.post("/api/admin/crud/reward", { name: "x" })).status).toBe(403);
    // Ravi (demo evaluator #2) is assigned only to the designathon, so Code Sprint submissions are off-limits
    const evaluator = new Client();
    expect((await evaluator.login("evaluator2@hexaverse.demo", process.env.DEMO_PASSWORD ?? "Demo@12345")).status).toBe(200);
    const unassigned = await prisma.submission.findFirstOrThrow({ where: { activity: { staff: { none: { user: { email: "evaluator2@hexaverse.demo" }, role: "EVALUATOR" } } } } });
    expect((await evaluator.post(`/api/admin/evaluations/${unassigned.id}`, { scores: {}, submit: false })).status).toBe(403);
    expect((await evaluator.get("/api/admin/candidates/export")).status).toBe(403);
    // CSRF: cross-site origin is refused even with a valid session
    const csrf = await cand.req("POST", "/api/me/notifications", { all: true }, { origin: "https://evil.example.com" });
    expect(csrf.status).toBe(403);
    // Rate limiting on login
    let limited = false;
    for (let i = 0; i < 14; i++) if ((await new Client().login(`ratelimit.${run}@e2e.test`, "x")).status === 429) { limited = true; break; }
    expect(limited).toBe(true);
  });
});
