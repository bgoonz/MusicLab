import { expect, it } from "vitest";
import { cutScript, runScript, standIn } from "./cut-script";

const FILE = "vocal-warm-ups.html";

/** The tool's own steps over a range of low to high, singing five notes up (7 half steps). No sound, no page. */
function warmUp(low: number, high: number) {
  const code = [
    "let range =",
    "let keys =",
    "let upSteps =",
    "let index =",
    "let running =",
    "let finished =",
    "let replanning =",
    "let sung =",
    "let topKey =",
    "function plan()",
    "function replan()",
    "function finishStep()",
    "function start()",
    "function stop()",
    "function move(",
  ].map((head) => cutScript(FILE, head));
  return runScript(
    `${code.join("\n")}
     const span = () => 7;
     range = { low: ${low}, high: ${high} };
     plan();
     return {
       start, stop, move,
       sing: (steps) => { for (let i = 0; i < steps; i++) finishStep(); },
       change: (low, high) => { range = { low, high }; replanning = true; },
       key: () => keys[index],
       place: () => index + 1,
       running: () => running,
     };`,
    { VOICES: { tenor: [0, 0] }, finding: false, step: standIn() },
  ) as {
    start(): void;
    stop(): void;
    move(by: number): void;
    sing(steps: number): void;
    change(low: number, high: number): void;
    key(): number;
    place(): number;
    running(): boolean;
  };
}

it("Stop in any key, the last one too, and Start carries on from it", () => {
  for (const steps of [0, 2, 3, 6]) {
    const tool = warmUp(48, 58); // four keys up, three back down
    tool.start();
    tool.sing(steps);
    tool.stop();
    tool.start();
    expect(tool.place()).toBe(steps + 1);
  }
});

it("sung to the end, Start begins at the bottom", () => {
  const tool = warmUp(48, 58);
  tool.start();
  tool.sing(7);
  expect(tool.running()).toBe(false);
  tool.start();
  expect(tool.place()).toBe(1);
});

it("a range made lower than the key stopped in carries on from its top", () => {
  const tool = warmUp(48, 58);
  tool.start();
  tool.sing(3);
  tool.change(48, 57);
  tool.stop();
  expect(tool.key()).toBe(50);
});

it("Higher in the last key, stopped on the way, goes on coming down", () => {
  const tool = warmUp(48, 58);
  tool.start();
  tool.sing(6);
  tool.stop();
  tool.move(1);
  expect([tool.key(), tool.place()]).toEqual([49, 6]);
});
