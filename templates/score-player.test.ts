import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cutScript, runScript } from "./cut-script";

// Score Player's adaptive practice (plan rank 2, 19 December 2026): after a Wait for me run with wrong
// notes, the weakest bars loop in Wait for me until clean twice, then in time from 70% up to the
// musician's speed, then back to the whole piece.
const source = readFileSync(new URL("./score-player.html", import.meta.url), "utf8");
const block = /\/\* drill-math:start \*\/([\s\S]*?)\/\* drill-math:end \*\//.exec(source)?.[1];
type Bars = { from: number; to: number };
type Drill = Bars & { clean: number; passes: number };
const { weakestBars, waitPass, timeRates } = new Function(
  `${block}; return { weakestBars, waitPass, timeRates };`,
)() as {
  weakestBars: (wrong: Map<number, number>, first: number, last: number) => Bars | null;
  waitPass: (drill: Drill, clean: boolean) => { drill: Drill; step: string };
  timeRates: (target: number) => { rate: number; rampTo: number };
};

describe("Score Player: looping the weakest bars", () => {
  it("picks the bar with the most wrong notes, with its worse neighbour", () => {
    expect(block).toBeDefined();
    expect(weakestBars(new Map(), 1, 8)).toBeNull();
    expect(weakestBars(new Map([[3, 2]]), 1, 8)).toEqual({ from: 3, to: 3 });
    expect(weakestBars(new Map([[3, 2], [4, 1], [2, 1]]), 1, 8)).toEqual({ from: 3, to: 4 });
    expect(weakestBars(new Map([[3, 2], [2, 1]]), 1, 8)).toEqual({ from: 2, to: 3 });
    // Only the bars that were played, never all of them, nothing in a single bar.
    expect(weakestBars(new Map([[1, 5], [6, 1]]), 5, 8)).toEqual({ from: 6, to: 6 });
    expect(weakestBars(new Map([[1, 1], [2, 2]]), 1, 2)).toEqual({ from: 2, to: 2 });
    expect(weakestBars(new Map([[1, 1]]), 1, 1)).toBeNull();
  });

  it("runs a scripted session in Wait for me: a miss, a clean pass, a retry, then in time", () => {
    let drill: Drill = { from: 3, to: 3, clean: 0, passes: 0 };
    const steps: string[] = [];
    for (const clean of [false, true, false, true, true]) {
      const next = waitPass(drill, clean);
      drill = next.drill;
      steps.push(next.step);
    }
    expect(steps).toEqual(["again", "again", "again", "again", "in time"]);
    expect(drill.passes).toBe(5);
  });

  it("plays in time from 70% of the musician's speed up to it", () => {
    expect(timeRates(1)).toEqual({ rate: 0.7, rampTo: 1 });
    expect(timeRates(0.8)).toEqual({ rate: 0.55, rampTo: 0.8 });
    expect(timeRates(0.3)).toEqual({ rate: 0.25, rampTo: 0.3 });
    expect(timeRates(0.25)).toEqual({ rate: 0.25, rampTo: 0.25 });
  });
});

describe("Score Player: opening another score", () => {
  it("starts its results again", async () => {
    const scope: Record<string, any> = {
      opening: 0,
      passes: 4,
      bestSpeed: 1.2,
      played: true,
      sheet: { load: async () => {}, info: {} },
    };
    await runScript(`${cutScript("score-player.html", "async function draw(")} return draw("", {});`, scope);
    expect([scope.passes, scope.bestSpeed, scope.played]).toEqual([0, 0, false]);
  });
});
