/** The clock bench's scoring (tests/bench/clock/analyse.ts), on made-up output with known faults. */
import { describe, expect, it } from "vitest";
import {
  onsetTime,
  scoreClock,
  type Requested,
  type TapOnset,
} from "./clock/analyse";

const RATE = 48_000;
const PRE = Math.round(RATE * 0.0025);

/** The tap's snippet of lab.sound.click's beep starting exactly at `t`, at a given oscillator phase. */
function beep(t: number, phase: number, gain = 0.3, tail = 0): TapOnset {
  const start = Math.round(t * RATE);
  const frame = start - PRE;
  const snippet = Array.from(
    { length: PRE + Math.round(RATE * 0.0075) },
    (_, i) => {
      const s = frame + i - start;
      const before =
        tail *
        Math.sin(2 * Math.PI * 900 * (i / RATE)) *
        Math.exp(-i / (RATE * 0.02));
      if (s < 0) return before;
      const time = s / RATE;
      const envelope =
        time < 0.001 ? time / 0.001 : Math.exp(-(time - 0.001) / 0.008);
      return (
        before + gain * envelope * Math.sin(phase + 2 * Math.PI * 1175 * time)
      );
    },
  );
  return { context: 1, frame, rate: RATE, peak: gain, snippet };
}

const asked = (t: number, accent = false): Requested => ({
  t,
  now: t - 0.15,
  audio: t - 0.1,
  accent,
});

describe("clock bench scoring", () => {
  it("times a click's attack within 0.15 ms from silence and 0.6 ms on another sound's tail, at any phase", () => {
    for (let k = 0; k < 24; k++) {
      const t = 10 + k * 0.5 + k / RATE / 7;
      const phase = (k / 24) * 2 * Math.PI;
      expect(Math.abs(onsetTime(beep(t, phase)) - t)).toBeLessThan(0.00015);
      expect(Math.abs(onsetTime(beep(t, phase, 0.3, 0.05)) - t)).toBeLessThan(
        0.0006,
      );
    }
  });

  it("finds missing, doubled, stacked, late and extra clicks and scores the gaps", () => {
    const times = Array.from({ length: 20 }, (_, i) => 10 + i * 0.5);
    const requested = times.map((t, i) => asked(t, i % 4 === 0));
    const onsets: TapOnset[] = [];
    times.forEach((t, i) => {
      if (i === 5) return; // missing
      if (i === 8) onsets.push(beep(t + 0.03, 0)); // doubled: a second attack 30 ms later
      if (i === 11) return void onsets.push(beep(t + 0.012, 0.4)); // 12 ms late
      onsets.push(beep(t, i, i === 14 ? 0.6 : 0.3)); // 14 is stacked (twice as loud)
    });
    onsets.push(beep(19.9, 1)); // extra: 400 ms after the last click, where nothing was asked for
    const score = scoreClock({
      requested,
      onsets,
      beats: times.map((t, i) => ({
        t,
        bar: i >> 2,
        beat: i % 4,
        bpm: 120,
        countingIn: false,
      })),
      from: 9.9,
      to: 20,
    });
    expect(score).toMatchObject({
      requested: 20,
      missing: 1,
      doubled: 1,
      stacked: 1,
      extra: 1,
      late10: 1,
      late50: 0,
      offGrid: 0,
      askedLate: 0,
      pass: false,
    });
    // 20 clicks: 19 gaps, less the four around the missing and doubled ones; the late one spoils two.
    expect(score.gaps).toBe(15);
    expect(score.gapsWithin2).toBeCloseTo((100 * 13) / 15);
    expect(score.offsetWorst).toBeCloseTo(12, 0);
  });

  it("passes a clean run and flags a click the tool asked for too late or off the grid", () => {
    const times = Array.from({ length: 16 }, (_, i) => 5 + i * 0.25);
    const requested = times.map((t) => asked(t));
    requested[3] = { ...requested[3]!, audio: times[3]! + 0.02 }; // asked 20 ms after its time
    requested.push(asked(5.1)); // not on a twelfth of the beat
    const onsets = [...times, 5.1].map((t, i) => beep(t, i));
    const beats = times.map((t, i) => ({
      t,
      bar: i >> 2,
      beat: i % 4,
      bpm: 240,
      countingIn: false,
    }));
    const score = scoreClock({ requested, onsets, beats, from: 4.9, to: 9 });
    expect(score).toMatchObject({
      missing: 0,
      doubled: 0,
      stacked: 0,
      extra: 0,
      askedLate: 1,
      offGrid: 1,
      beatGridWorst: 0,
    });
    expect(score.gapsWithin2).toBe(100);
    expect(score.pass).toBe(true);
  });

  it("counts only the span it is given, and gives an attack at its edge to the click outside it", () => {
    const times = Array.from({ length: 10 }, (_, i) => 1 + i * 0.5);
    const requested = times.map((t) => asked(t));
    // The click at 1.0 sounds 3 ms late, just inside a span that starts at 1.001.
    const onsets = times.map((t, i) => beep(i === 0 ? t + 0.003 : t, i));
    const score = scoreClock({
      requested,
      onsets,
      beats: [],
      from: 1.001,
      to: 5.2,
    });
    expect(score).toMatchObject({
      requested: 8,
      attacks: 8,
      missing: 0,
      extra: 0,
    });
  });
});
