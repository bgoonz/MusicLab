import { describe, expect, it } from "vitest";
import { passesToTarget, planLoop, secondsToTarget, tempoForPass } from "./loop";
import { positionAt } from "./position";

const PPQ = 192;
const fourFour = { beats: 4, unit: 4 };

describe("loop plans", () => {
  it("fills in defaults and refuses impossible ranges", () => {
    expect(planLoop({ from: 4, to: 7 })).toEqual({ from: 4, to: 7, repeats: null, then: "stop", ramp: null });
    expect(planLoop({ from: 2 })).toMatchObject({ from: 2, to: 2 });
    expect(planLoop({ repeats: 3, then: "continue" })).toMatchObject({ repeats: 3, then: "continue" });
    expect(() => planLoop({ from: -1 })).toThrow(RangeError);
    expect(() => planLoop({ from: 4, to: 3 })).toThrow(RangeError);
    expect(() => planLoop({ repeats: 0 })).toThrow(RangeError);
    expect(() => planLoop({ ramp: { start: 60, target: 90, step: 0 } })).toThrow(RangeError);
  });

  it("ramps the tempo pass by pass up to the target", () => {
    const ramp = planLoop({ ramp: { start: 60, target: 70, step: 4 } }).ramp!;
    expect([0, 1, 2, 3, 4].map((pass) => tempoForPass(pass, ramp))).toEqual([60, 64, 68, 70, 70]);
    expect(passesToTarget(ramp)).toBe(3);
  });

  it("can hold each tempo for several passes, and ramp down", () => {
    const ramp = planLoop({ ramp: { start: 100, target: 90, step: 5, every: 2 } }).ramp!;
    expect([0, 1, 2, 3, 4, 5].map((pass) => tempoForPass(pass, ramp))).toEqual([100, 100, 95, 95, 90, 90]);
    expect(passesToTarget(ramp)).toBe(4);
  });

  it("estimates the time to reach the target", () => {
    const ramp = planLoop({ ramp: { start: 60, target: 120, step: 60 } }).ramp!;
    // One pass of 4 beats at 60 BPM before the target.
    expect(secondsToTarget(ramp, 4)).toBeCloseTo(4);
  });
});

describe("positions when the clock starts at a loop", () => {
  it("numbers bars from the loop's first bar after the count-in", () => {
    const perBar = PPQ * 4;
    const options = { ppq: PPQ, meter: fourFour, countInBars: 1, startBar: 8 };
    expect(positionAt(0, options)).toMatchObject({ bar: -1, countingIn: true, isDownbeat: true });
    expect(positionAt(perBar, options)).toMatchObject({ bar: 8, beat: 0, countingIn: false, isDownbeat: true });
    expect(positionAt(perBar * 2 + PPQ, options)).toMatchObject({ bar: 9, beat: 1 });
  });
});
