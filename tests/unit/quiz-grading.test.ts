import { describe, expect, it } from "vitest";
import { grade, scoreAnswer, normaliseQuestion, publicQuestion } from "@/lib/services/quiz";

const q = (type: string, options: unknown, answer: unknown) => ({ type, options, answer }) as never;

describe("quiz grading", () => {
  it("grades single, multiple and true/false", () => {
    expect(grade(q("SINGLE", ["a", "b"], [1]), [1])).toBe(true);
    expect(grade(q("SINGLE", ["a", "b"], [1]), [0])).toBe(false);
    expect(grade(q("MULTIPLE", ["a", "b", "c"], [0, 2]), [2, 0])).toBe(true);
    expect(grade(q("MULTIPLE", ["a", "b", "c"], [0, 2]), [0])).toBe(false);
    expect(grade(q("TRUE_FALSE", ["True", "False"], [1]), [1])).toBe(true);
  });
  it("grades fill-in-the-blank case-insensitively and numeric with tolerance", () => {
    expect(grade(q("FILL_BLANK", null, ["DISTINCT"]), "  distinct ")).toBe(true);
    expect(grade(q("FILL_BLANK", null, ["DISTINCT"]), "unique")).toBe(false);
    expect(grade(q("NUMERIC", null, { value: 3.14, tolerance: 0.01 }), 3.141)).toBe(true);
    expect(grade(q("NUMERIC", null, { value: 3.14, tolerance: 0.01 }), "3.2")).toBe(false);
  });
  it("grades order and match exactly", () => {
    expect(grade(q("ORDER", ["a", "b", "c"], [0, 1, 2]), [0, 1, 2])).toBe(true);
    expect(grade(q("ORDER", ["a", "b", "c"], [0, 1, 2]), [1, 0, 2])).toBe(false);
    expect(grade(q("MATCH", { left: ["x", "y"], right: ["1", "2"] }, [0, 1]), [0, 1])).toBe(true);
  });
  it("never auto-marks open answers correct", () => {
    expect(grade(q("OPEN", null, null), "anything")).toBe(false);
  });
  it("applies speed bonus, streak bonus and multipliers", () => {
    expect(scoreAnswer({ correct: false, points: 100, responseMs: 0, limitMs: 20000, speedBonus: true, streak: 0 })).toBe(0);
    expect(scoreAnswer({ correct: true, points: 100, responseMs: 0, limitMs: 20000, speedBonus: true, streak: 0 })).toBe(100);
    expect(scoreAnswer({ correct: true, points: 100, responseMs: 20000, limitMs: 20000, speedBonus: true, streak: 0 })).toBe(50);
    expect(scoreAnswer({ correct: true, points: 100, responseMs: 0, limitMs: 20000, speedBonus: false, streak: 3 })).toBe(130);
    expect(scoreAnswer({ correct: true, points: 100, responseMs: 0, limitMs: 20000, speedBonus: false, streak: 0, multiplier: 3 })).toBe(300);
  });
  it("validates question shapes", () => {
    expect(() => normaliseQuestion({ bankId: "b", type: "SINGLE", prompt: "Pick one", options: ["a"], answer: [0], difficulty: "MEDIUM", points: 100, timeLimit: 20, tags: [] })).toThrow();
    const tf = normaliseQuestion({ bankId: "b", type: "TRUE_FALSE", prompt: "Is it?", answer: [0], difficulty: "MEDIUM", points: 100, timeLimit: 20, tags: [] });
    expect(tf.options).toEqual(["True", "False"]);
  });
  it("never leaks answers in the public question view", () => {
    const pub = publicQuestion({ id: "1", type: "SINGLE", prompt: "p", options: ["a", "b"], answer: [1], code: null, mediaUrl: null, points: 100, timeLimit: 20, topic: "t" } as never, [1, 0]);
    expect(JSON.stringify(pub)).not.toContain("answer");
    expect((pub as { options: { i: number }[] }).options.map((o) => o.i)).toEqual([1, 0]);
  });
});
