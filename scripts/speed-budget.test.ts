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
  it("is the 300 KiB Brotli budget of performance-next.md and the professional tool plan", () => {
    expect(HOME_JS_BUDGET_KIB).toBe(300);
  });

  it("passes at the budget and fails one byte over", () => {
    const at = judgeHomeJs([{ file: "a.js", bytes: kib(300) }]);
    expect(at.ok).toBe(true);
    expect(at.overKiB).toBe(0);
    const over = judgeHomeJs([{ file: "a.js", bytes: kib(300) + 1 }]);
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
    expect(result.overKiB).toBeCloseTo(33, 5);
    expect(result.largest.map((s) => s.file)).toEqual([
      "entry.js",
      "firestore.js",
      "small.js",
    ]);
  });
});

describe("time to ready budget", () => {
  it("is 2.5 seconds", () => {
    expect(READY_BUDGET_MS).toBe(2500);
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
  const run = { readyMs: 5000, transferBytes: kib(800) };
  expect(judgeTransfer([run], false).ok).toBe(true);
  expect(
    judgeTransfer([run, { ...run, transferBytes: kib(930) }], false).ok,
  ).toBe(false);
  expect(judgeTransfer([run], true).ok).toBe(false);
  expect(judgeTransfer([{ ...run, transferBytes: kib(5) }], true).ok).toBe(
    true,
  );
  expect(judgeTransfer([{ ...run, readyMs: null }], false).ok).toBe(false);
  expect(judgeTransfer([], false).ok).toBe(false);
});
