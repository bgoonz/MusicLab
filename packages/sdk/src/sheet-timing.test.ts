import { describe, expect, it } from "vitest";
import { stepAt, stepRange, timeSteps, type Step } from "./sheet-timing";

const note = (midi: number, length = 0.25) => ({ midi, length, part: 0 });
/** Quarter notes in 4/4, `bars` bars, at `bpm`. */
function quarters(bars: number, bpm = 120): Step[] {
  const steps: Step[] = [];
  for (let i = 0; i < bars * 4; i++)
    steps.push({
      at: i * 0.25,
      bpm,
      measure: Math.floor(i / 4),
      notes: [note(60 + i)],
    });
  return steps;
}
const fourFour = () => 1;

describe("sheet timing", () => {
  it("turns whole-note positions into seconds at each step's tempo", () => {
    const steps = quarters(1, 120);
    steps[2]!.bpm = 60; // the third beat and on at half speed
    const times = timeSteps(steps).map((s) => s.time);
    expect(times).toEqual([0, 0.5, 1, 2]);
  });

  it("finds a bar range and its length, the last bar kept whole", () => {
    const steps = timeSteps(quarters(4));
    const range = stepRange(steps, 1, 2, fourFour)!;
    expect(range.first).toBe(4);
    expect(range.end).toBe(12);
    expect(range.startTime).toBe(2);
    expect(range.endTime).toBe(6);
    // To the end of the piece: the last bar's last beat still counts.
    expect(stepRange(steps, 3, 3, fourFour)!.endTime).toBe(8);
    expect(stepRange(steps, 9, 9, fourFour)).toBeNull();
  });

  it("ends a range where a repeat jumps back after its last bar", () => {
    // Bars 0, 1, 0, 1, 2 (a repeat of the first two bars), in half notes.
    const order = [0, 1, 0, 1, 2];
    const steps = timeSteps(
      order.flatMap((measure, pass) =>
        [0, 0.5].map((offset) => ({
          at: pass + offset,
          bpm: 120,
          measure,
          notes: [note(60, 0.5)],
        })),
      ),
    );
    const range = stepRange(steps, 0, 1, fourFour)!;
    expect(range.first).toBe(0);
    expect(range.end).toBe(4);
    expect(range.endTime).toBe(4);
  });

  it("finds the step playing at a time", () => {
    const steps = timeSteps(quarters(2));
    expect(stepAt(steps, 0)).toBe(0);
    expect(stepAt(steps, 0.74)).toBe(1);
    expect(stepAt(steps, 1.5, 1)).toBe(3);
    expect(stepAt(steps, 0.2, 5)).toBe(0);
    expect(stepAt(steps, 99)).toBe(7);
  });
});
