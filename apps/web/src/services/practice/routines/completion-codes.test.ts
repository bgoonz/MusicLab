import { describe, expect, it } from "vitest";
import {
  describeCode,
  describeScore,
  scoresFrom,
  signedTime,
} from "./completion-codes";

describe("describeCode", () => {
  const good = {
    valid: true,
    shareId: "s1",
    uid: "u1",
    title: "Scales",
    seconds: 1650,
    at: Date.UTC(2026, 11, 3, 15),
  };
  it("confirms a matching code with its minutes", () => {
    const result = describeCode(good, "s1", "u1");
    expect(result.ok).toBe(true);
    expect(result.text).toContain("Signed time report");
    expect(result.text).toContain("at least 27 min");
    expect(result.text).toContain("not whether anyone practiced");
    expect(result.text).toContain("elapsed time only");
    expect(result.lines).toBeUndefined();
  });
  it("adds a plain line per drill for a code with scores, and says where they came from", () => {
    const result = describeCode(
      {
        ...good,
        results: [
          { title: "Interval Reader", correct: 18, attempts: 20 },
          { title: "Gap Click Ramp", reps: 6 },
        ],
      },
      "s1",
      "u1",
    );
    expect(result.ok).toBe(true);
    expect(result.lines).toEqual([
      "Interval Reader: 18 of 20 right",
      "Gap Click Ramp: 6 reps",
    ]);
    expect(result.text).toContain(
      "reported by each tool on the student's device",
    );
    expect(result.text).toContain("can't be edited afterwards");
    expect(result.text).toContain("aren't proof of how anyone played");
    // A code that checks out for another routine still says so, scores or not.
    expect(
      describeCode({ ...good, results: [{ title: "X", reps: 1 }] }, "s2").text,
    ).toContain("different routine");
  });
  it("refuses tampered codes, other routines and other students", () => {
    expect(describeCode({ valid: false }, "s1").ok).toBe(false);
    expect(describeCode(good, "s2").text).toContain("different routine");
    expect(describeCode(good, "s1", "u9").text).toContain("different student");
    expect(describeCode(null, "s1").ok).toBe(false);
  });
});

describe("scores in completion codes", () => {
  it("words each kind of score", () => {
    expect(
      describeScore({ title: "Interval Reader", correct: 18, attempts: 20 }),
    ).toBe("Interval Reader: 18 of 20 right");
    expect(describeScore({ title: "Gap Click Ramp", reps: 6 })).toBe(
      "Gap Click Ramp: 6 reps",
    );
    expect(describeScore({ title: "Gap Click Ramp", reps: 1 })).toBe(
      "Gap Click Ramp: 1 rep",
    );
    expect(describeScore({ title: "Quiz", correct: 4 })).toBe("Quiz: 4 right");
    expect(describeScore({ title: "Quiz", attempts: 9 })).toBe(
      "Quiz: 9 attempts",
    );
    expect(
      describeScore({ title: "Both", correct: 3, attempts: 4, reps: 2 }),
    ).toBe("Both: 3 of 4 right, 2 reps");
  });
  it("takes each drill's reported result: tool title, correct, attempts and reps, at most 12, cut and clamped", () => {
    const outcomes = [
      {
        title: "Interval Reader",
        result: {
          correct: 18,
          attempts: 20,
          summary: "not sent",
          missed: ["m3"],
        },
      },
      { title: "Gap Click Ramp", result: { reps: 6 } },
      { title: "No result", result: null },
      { title: "Only a summary", result: { summary: "Nice" } },
      {
        title: "T".repeat(80),
        result: { correct: 20_000, attempts: -3, reps: 2.9 },
      },
      ...Array.from({ length: 20 }, (_, i) => ({
        title: `Drill ${i}`,
        result: { reps: i },
      })),
    ];
    const scores = scoresFrom(outcomes);
    expect(scores).toHaveLength(12);
    expect(scores.slice(0, 3)).toEqual([
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6 },
      { title: "T".repeat(60), correct: 10_000, attempts: 0, reps: 2 },
    ]);
    expect(scoresFrom([])).toEqual([]);
  });
});

it("a code for seconds doesn't say 0 min, and an undone only pass is no score", () => {
  expect(signedTime(25)).toBe("under 1 min");
  expect(signedTime(130)).toBe("at least 2 min");
  const report = describeCode({ valid: true, shareId: "s", seconds: 25 }, "s");
  expect(report.text).toContain("report: under 1 min with");
  expect(
    scoresFrom([
      { title: "Clean reps", result: { attempts: 0, correct: 0 } },
      { title: "Quiz", result: { attempts: 3, correct: 0 } },
    ]),
  ).toEqual([{ title: "Quiz", attempts: 3, correct: 0 }]);
});
