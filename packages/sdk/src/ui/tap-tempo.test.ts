import { describe, expect, it } from "vitest";
import { tapTempo } from "./tap-tempo";

describe("tapTempo (pass 3 T-3)", () => {
  const run = (times: number[]) => {
    let taps: number[] = [];
    let bpm: number | null = null;
    for (const t of times) ({ taps, bpm } = tapTempo(taps, t));
    return bpm;
  };
  it("shows a tempo from the second tap", () => {
    expect(run([0])).toBeNull();
    expect(run([0, 500])).toBeCloseTo(120);
  });
  it("reads slow tempos down to 20 BPM", () => {
    expect(run([0, 3000, 6000])).toBeCloseTo(20);
    expect(run([0, 1500, 3000])).toBeCloseTo(40);
  });
  it("starts again after a long pause", () => {
    expect(run([0, 500, 1000, 5000])).toBeNull();
    expect(run([0, 500, 1000, 5000, 5600])).toBeCloseTo(100);
  });
  it("leaves one stumbled tap out of the average", () => {
    expect(run([0, 500, 1000, 1500, 2300, 2800, 3300])).toBeCloseTo(120);
  });
  it("follows a change of tempo after two taps at the new speed", () => {
    expect(run([0, 500, 1000, 1500, 2000, 2300, 2600])).toBeCloseTo(200);
  });
  it("takes the last gap when two gaps are too far apart to agree", () => {
    expect(run([0, 500, 1500])).toBeCloseTo(60);
    expect(run([0, 300, 1200])).toBeCloseTo(66.67, 1);
    expect(run([0, 500, 1350])).toBeCloseTo(70.59, 1);
    expect(run([0, 500, 1500, 2000, 3000])).toBeCloseTo(60);
  });
  it("ignores a time that goes backwards", () => {
    expect(run([1000, 900])).toBeNull();
  });
});
