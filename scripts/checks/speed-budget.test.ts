import { describe, expect, it } from "vitest";
import {
  HOME_JS_BUDGET_KIB,
  READY_BUDGET_MS,
  judgeHomeJs,
  judgeReady,
  judgeTransfer,
  median,
} from "./speed-budget.mjs";

const kib = (n: number) => Math.round(n * 1024);

describe("homepage JavaScript budget", () => {
  it("is what the homepage loads since 29 December 2026 and a little more, under the 300 KiB goal", () => {
    expect(HOME_JS_BUDGET_KIB).toBe(225);
  });

  it("passes at the budget and fails one byte over", () => {
    const at = judgeHomeJs([{ file: "a.js", bytes: kib(225) }]);
    expect(at.ok).toBe(true);
    expect(at.overKiB).toBe(0);
    const over = judgeHomeJs([{ file: "a.js", bytes: kib(225) + 1 }]);
    expect(over.ok).toBe(false);
    expect(over.overKiB).toBeGreaterThan(0);
  });

  it("adds every script, the idle ones too, and names the largest", () => {
    const result = judgeHomeJs([
      { file: "entry.js", bytes: kib(190) },
      { file: "firestore.js", bytes: kib(142) },
      { file: "small.js", bytes: kib(1) },
    ]);
    expect(result.kib).toBeCloseTo(333, 5);
    expect(result.ok).toBe(false);
    expect(result.overKiB).toBeCloseTo(108, 5);
    expect(result.largest.map((s) => s.file)).toEqual([
      "entry.js",
      "firestore.js",
      "small.js",
    ]);
  });
});

describe("time to ready budget", () => {
  it("is a little under the goal of 2.5 seconds", () => {
    expect(READY_BUDGET_MS).toBe(2400);
  });

  it("takes the median of the runs", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it("passes a page whose median is within the budget, even with one slow run", () => {
    const { results, ok } = judgeReady([
      { page: "metronome", runs: [2000, 2400, 6000] },
    ]);
    expect(results[0]!.medianMs).toBe(2400);
    expect(results[0]!.worstMs).toBe(6000);
    expect(ok).toBe(true);
  });

  it("fails when any page's median passes the budget", () => {
    const { ok, results } = judgeReady([
      { page: "metronome", runs: [1000, 1100, 1200] },
      { page: "looper", runs: [2600, 2700, 2800] },
    ]);
    expect(results.map((r) => r.ok)).toEqual([true, false]);
    expect(ok).toBe(false);
  });

  it("fails a page that never became ready", () => {
    expect(judgeReady([{ page: "tuner", runs: [1000, null, 1100] }]).ok).toBe(
      false,
    );
    expect(judgeReady([{ page: "tuner", runs: [null] }]).ok).toBe(false);
  });
});

it("checks each transfer, including cache misses on a warm visit and missing first actions", () => {
  const run = { readyMs: 5000, transferBytes: kib(300) };
  expect(judgeTransfer([run], "first").ok).toBe(true);
  expect(
    judgeTransfer([run, { ...run, transferBytes: kib(340) }], "first").ok,
  ).toBe(false);
  // Without the head start the app comes first, so there is more before the tool.
  expect(
    judgeTransfer([{ ...run, transferBytes: kib(600) }], "safari").ok,
  ).toBe(true);
  expect(
    judgeTransfer([{ ...run, transferBytes: kib(630) }], "safari").ok,
  ).toBe(false);
  expect(judgeTransfer([run], "warm").ok).toBe(false);
  expect(judgeTransfer([{ ...run, transferBytes: kib(5) }], "warm").ok).toBe(
    true,
  );
  expect(judgeTransfer([{ ...run, readyMs: null }], "first").ok).toBe(false);
  expect(judgeTransfer([], "first").ok).toBe(false);
});
