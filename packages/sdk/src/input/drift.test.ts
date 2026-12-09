import { describe, expect, it } from "vitest";
import { drift } from "./drift";

// Two bars of 4/4 at 120 BPM (0.5 s a beat): bar 1 sounding, bar 2 silent, then a sounding downbeat.
const beats = Array.from({ length: 9 }, (_, i) => ({
  time: i * 0.5,
  silent: i >= 4 && i < 8,
}));

describe("lab.score.drift", () => {
  it("measures a player rushing through the silent bar and where they were when it came back", () => {
    // On time while the click plays, then 15 ms earlier each silent beat, and 70 ms early on its return.
    const played = [
      0,
      0.5,
      1,
      1.5,
      2 - 0.015,
      2.5 - 0.03,
      3 - 0.045,
      3.5 - 0.06,
      4 - 0.07,
    ];
    const result = drift(beats, played);
    expect(result.silent).toEqual({
      meanMs: -37,
      msPerBeat: -15,
      played: 4,
      total: 4,
    });
    expect(result.tendency).toBe("rushing");
    expect(result.returnMs).toBe(-70);
    expect(result.beats[0]).toEqual({ time: 0, silent: false, offsetMs: 0 });
  });

  it("calls a player who drifts late dragging, and a steady one steady", () => {
    const late = beats.map((b, i) => b.time + (b.silent ? 0.02 * (i - 3) : 0));
    expect(drift(beats, late).tendency).toBe("dragging");
    const steady = beats.map((b) => b.time + 0.02);
    expect(drift(beats, steady)).toMatchObject({
      tendency: "steady",
      silent: { meanMs: 20, msPerBeat: 0 },
    });
  });

  it("leaves beats nobody played as null, and uses each played time once", () => {
    const result = drift(beats, [0, 0.01, 2.19]);
    expect(result.beats.map((b) => b.offsetMs)).toEqual([
      0,
      null,
      null,
      null,
      190,
      null,
      null,
      null,
      null,
    ]);
    expect(result.silent).toEqual({
      meanMs: 190,
      msPerBeat: null,
      played: 1,
      total: 4,
    });
    expect(result.tendency).toBeNull();
    expect(result.returnMs).toBeNull();
  });
});
