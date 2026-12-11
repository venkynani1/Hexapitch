import { describe, expect, it } from "vitest";
import { signJwt, verifyJwt, hmac, safeEqual, shortCode, generateTempPassword } from "@/lib/crypto";
import { validatePasswordStrength } from "@/lib/auth";
import { sanitise } from "@/lib/services/community";
import { parseCsv, suggestMapping } from "@/lib/services/candidates";
import { matchesAudience } from "@/lib/services/audience";
import { scoreBuiltin, builtinChallenge } from "@/lib/services/games";
import { levelFor } from "@/lib/config";

describe("tokens and signatures", () => {
  it("signs and verifies JWTs, rejecting tampering and expiry", () => {
    const t = signJwt({ sub: "u1" }, 60);
    expect(verifyJwt<{ sub: string }>(t)?.sub).toBe("u1");
    const [h, b, s] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", exp: 9999999999 })).toString("base64url");
    expect(verifyJwt(`${h}.${forged}.${s}`)).toBeNull();
    expect(verifyJwt(signJwt({ sub: "u1" }, -10))).toBeNull();
    expect(verifyJwt(t, "other-secret")).toBeNull();
    void b;
  });
  it("compares HMACs in constant time", () => {
    const a = hmac("k", "payload");
    expect(safeEqual(a, hmac("k", "payload"))).toBe(true);
    expect(safeEqual(a, hmac("k2", "payload"))).toBe(false);
  });
  it("generates readable codes and strong temp passwords", () => {
    expect(shortCode(6)).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(validatePasswordStrength(generateTempPassword() + "Aa1")).toBeNull();
    expect(validatePasswordStrength("short")).not.toBeNull();
  });
});

describe("privacy & input handling", () => {
  it("hides contact details in community posts", () => {
    const s = sanitise("Mail me at a.b@example.com or call +91 98765 43210", []);
    expect(s).not.toContain("example.com");
    expect(s).not.toContain("98765");
  });
  it("parses quoted CSV and maps headers", () => {
    const rows = parseCsv('Full Name,E-mail,College\n"Doe, Jane",jane@x.com,"A ""B"" C"\n');
    expect(rows[1]).toEqual(["Doe, Jane", "jane@x.com", 'A "B" C']);
    expect(suggestMapping(rows[0])).toMatchObject({ name: "Full Name", email: "E-mail", college: "College" });
  });
  it("matches audiences", () => {
    const p = { batchId: "b1", collegeId: "c1", trackId: "t1", houseId: "h1" };
    expect(matchesAudience(p, null)).toBe(true);
    expect(matchesAudience(p, { batchIds: ["b1"] })).toBe(true);
    expect(matchesAudience(p, { batchIds: ["b2"] })).toBe(false);
    expect(matchesAudience(p, { groupIds: ["g1"] }, ["g1"])).toBe(true);
  });
});

describe("built-in game anti-cheat", () => {
  it("scores scramble server-side from the seed", () => {
    const { words } = builtinChallenge("scramble", 123) as { words: string[] };
    expect(words).toHaveLength(8);
    const none = scoreBuiltin("scramble", 123, Date.now() - 30000, { answers: [] });
    expect(none.score).toBe(0);
  });
  it("rejects impossible memory and reaction results", () => {
    expect(() => scoreBuiltin("memory", 1, Date.now() - 100, { moves: 8 })).toThrow();
    expect(() => scoreBuiltin("reaction", 1, Date.now() - 10000, { times: [10, 10, 10, 10, 10] })).toThrow();
    expect(scoreBuiltin("reaction", 1, Date.now() - 10000, { times: [250, 250, 250, 250, 250] }).score).toBe(750);
  });
});

describe("levels", () => {
  it("computes level and progress", () => {
    expect(levelFor(0).name).toBe("Rookie");
    expect(levelFor(150).name).toBe("Explorer");
    expect(levelFor(99999).name).toBe("HexaImmortal");
    expect(levelFor(75).progress).toBeCloseTo(0.5);
  });
});
