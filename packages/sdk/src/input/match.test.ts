import { describe, expect, it } from "vitest";
import { matchPerformance, timingWords, toMidi } from "./match";
import {
  analyzeCalibration,
  calibrationSchedule,
  clampLatencyMs,
} from "./calibration";

const at = (...times: number[]) => times.map((time) => ({ time }));

describe("matchPerformance", () => {
  it("rates each note by its offset and signs early and late", () => {
    const result = matchPerformance(at(1, 2, 3, 4), [0.99, 2.05, 3.12, 4.2]);
    expect(result.results.map((r) => [r.rating, r.offsetMs])).toEqual([
      ["good", -10],
      ["ok", 50],
      ["off", 120],
      ["missed", null],
    ]);
    expect(result.extras.map((e) => e.time)).toEqual([4.2]);
    expect(result).toMatchObject({
      notes: 4,
      matched: 3,
      good: 1,
      ok: 1,
      off: 1,
      missed: 1,
      extra: 1,
      meanOffsetMs: 53,
      meanAbsOffsetMs: 60,
    });
  });

  it("gives each played note to at most one expected note, and the closest pairing wins", () => {
    // Two taps near the first note: one matches, the other is extra rather than stealing note 2.
    const result = matchPerformance(at(1, 1.5), [0.97, 1.02, 1.49]);
    expect(result.results.map((r) => r.played?.index)).toEqual([1, 2]);
    expect(result.extras.map((e) => e.index)).toEqual([0]);
  });

  it("doesn't cross: a late tap for note 1 isn't paired with note 2 out of order", () => {
    const result = matchPerformance(at(1, 1.2), [1.13, 1.21], { missMs: 150 });
    expect(result.results.map((r) => r.offsetMs)).toEqual([130, 10]);
  });

  it("keeps up with a take of twelve thousand notes, half an hour of sixteenths", () => {
    const beats = Array.from({ length: 12_000 }, (_, i) => i * 0.15);
    // Every tenth note left out, and a stray tap a little later.
    const taps = beats.map((time, i) => time + (i % 10 ? 0.01 : 0.075));
    const started = performance.now();
    const result = matchPerformance(
      beats.map((time, i) => ({ time, bar: Math.floor(i / 2_000) })),
      [...taps, 2_000],
      { okMs: 50, missMs: 60 },
    );
    // About 20 ms; a table of every note by every tap took over a second and a gigabyte.
    expect(performance.now() - started).toBeLessThan(500);
    expect(result).toMatchObject({ matched: 10_800, missed: 1_200 });
    expect(result.extras).toHaveLength(1_201);
    expect(result.extras.at(-1)).toMatchObject({ time: 2_000, bar: 5 });
  });

  it("takes a chord's notes in any order, by pitch", () => {
    const chord = [60, 64, 67].map((pitch) => ({ time: 1, pitch }));
    const rolled = matchPerformance(chord, [
      { time: 0.99, pitch: 67 },
      { time: 1, pitch: 64 },
      { time: 1.01, pitch: 60 },
    ]);
    expect(rolled.results.map((r) => [r.pitchOk, r.offsetMs])).toEqual([
      [true, 10],
      [true, 0],
      [true, -10],
    ]);
    // One wrong key: only that note is wrong, whatever the order.
    const slip = matchPerformance(chord, [
      { time: 0.99, pitch: 67 },
      { time: 1, pitch: 65 },
      { time: 1.01, pitch: 60 },
    ]);
    expect(slip.results.map((r) => r.pitchOk)).toEqual([true, false, true]);
    expect(slip.results[1]!.played?.pitch).toBe(65);
    // A wrong key as well as all the right ones: the wrong one is the extra.
    const brushed = matchPerformance(chord, [
      { time: 0.98, pitch: 67 },
      { time: 0.99, pitch: 65 },
      { time: 1, pitch: 64 },
      { time: 1.03, pitch: 60 },
    ]);
    expect(brushed.results.map((r) => r.pitchOk)).toEqual([true, true, true]);
    expect(brushed.extras.map((e) => e.pitch)).toEqual([65]);
  });

  it("keeps two chords in a row apart, each in its own order", () => {
    const expected = [
      { time: 1, pitch: 60 },
      { time: 1, pitch: 64 },
      { time: 1.2, pitch: 62 },
      { time: 1.2, pitch: 60 },
    ];
    const result = matchPerformance(expected, [
      { time: 1, pitch: 64 },
      { time: 1.01, pitch: 60 },
      { time: 1.2, pitch: 60 },
      { time: 1.21, pitch: 62 },
    ]);
    expect(result.results.map((r) => r.played?.index)).toEqual([1, 0, 3, 2]);
    expect(result.results.every((r) => r.pitchOk)).toBe(true);
  });

  it("applies a latency offset and custom windows", () => {
    const result = matchPerformance(at(1), [1.06], {
      latencyMs: 50,
      goodMs: 15,
    });
    expect(result.results[0]).toMatchObject({ rating: "good", offsetMs: 10 });
    expect(
      matchPerformance(at(1), [1.06], { missMs: 40, okMs: 30, goodMs: 20 })
        .missed,
    ).toBe(1);
  });

  it("accepts beat-relative notes and works out bars", () => {
    const result = matchPerformance(
      [{ beat: 0 }, { beat: 1.5 }, { beat: 4 }, { beat: 6 }],
      [10, 10.75, 12.01],
      { bpm: 120, start: 10 },
    );
    expect(result.results.map((r) => r.time)).toEqual([10, 10.75, 12, 13]);
    expect(result.bars.map((b) => [b.bar, b.matched, b.missed])).toEqual([
      [0, 2, 0],
      [1, 1, 1],
    ]);
    expect(result.bars[0]!.score).toBe(100);
  });

  it("checks pitch when notes have one, preferring the right note", () => {
    const expected = [
      { time: 1, pitch: "C4" },
      { time: 2, pitch: 64 },
    ];
    const result = matchPerformance(expected, [
      { time: 1.01, midi: 60 },
      { time: 2, note: "F4" },
    ]);
    expect(result.results.map((r) => r.pitchOk)).toEqual([true, false]);
    expect(result.wrongPitch).toBe(1);
    // Octaves can count as right.
    expect(
      matchPerformance([{ time: 1, pitch: "C4" }], [{ time: 1, pitch: "C5" }], {
        pitch: "pitch-class",
      }).results[0]!.pitchOk,
    ).toBe(true);
    // A right note slightly further away beats a wrong one dead on.
    const choice = matchPerformance(
      [{ time: 1, pitch: 60 }],
      [
        { time: 1, pitch: 62 },
        { time: 1.04, pitch: 60 },
      ],
    );
    expect(choice.results[0]!.played!.index).toBe(1);
  });

  it("ignores MIDI note-offs", () => {
    const result = matchPerformance(at(1), [
      { time: 1, midi: 60, type: "note-on" },
      { time: 1.1, midi: 60, type: "note-off" },
    ]);
    expect(result).toMatchObject({ matched: 1, extra: 0 });
  });

  it("leaves notes whose window is still open as pending while scoring live", () => {
    const result = matchPerformance(at(1, 2, 3), [1.01], { now: 2.05 });
    expect(result.results.map((r) => r.rating)).toEqual([
      "good",
      "pending",
      "pending",
    ]);
    expect(result).toMatchObject({
      notes: 1,
      missed: 0,
      pending: 2,
      score: 100,
    });
    expect(
      matchPerformance(at(1, 2, 3), [1.01], { now: 2.2 }).results[1]!.rating,
    ).toBe("missed");
  });

  it("scores 0–100 with extras costing, and reports a tendency", () => {
    expect(matchPerformance(at(1, 2), [1, 2]).score).toBe(100);
    expect(matchPerformance(at(1, 2), [1]).score).toBe(50);
    expect(matchPerformance(at(1, 2), [1, 1.5, 2]).score).toBe(75);
    expect(matchPerformance(at(1, 2), [0.97, 1.96]).tendency).toBe("early");
    expect(matchPerformance(at(1, 2), [1.02, 2.03]).tendency).toBe("late");
    expect(matchPerformance([], []).score).toBe(100);
  });

  it("keeps results in the order the notes were given, with their ids", () => {
    const result = matchPerformance(
      [
        { time: 2, id: "b" },
        { time: 1, id: "a" },
      ],
      [1, 2],
    );
    expect(result.results.map((r) => [r.index, r.id, r.rating])).toEqual([
      [0, "b", "good"],
      [1, "a", "good"],
    ]);
  });

  it("summarises each pass through a loop, with its own bars", () => {
    const expected = [0, 1].flatMap((pass) =>
      [0, 1].map((bar) => ({
        time: pass * 4 + bar * 2 + 1,
        bar: bar + 4,
        pass,
      })),
    );
    // Pass 0 clean; pass 1 misses bar 5 and has an extra in bar 4.
    const result = matchPerformance(expected, [1, 3, 5.01, 5.6]);
    expect(
      result.passes.map((p) => [p.pass, p.score, p.missed, p.extra]),
    ).toEqual([
      [0, 100, 0, 0],
      [1, 25, 1, 1],
    ]);
    expect(result.passes[1]!.bars.map((b) => [b.bar, b.matched])).toEqual([
      [4, 1],
      [5, 0],
    ]);
    expect(result.results.map((r) => r.pass)).toEqual([0, 0, 1, 1]);
    expect(result.extras[0]).toMatchObject({ bar: 4, pass: 1 });
    // Without passes there is one, pass 0.
    expect(matchPerformance(at(1), [1]).passes.map((p) => p.pass)).toEqual([0]);
  });

  it("names a note without a time", () => {
    expect(() => matchPerformance([{}], [])).toThrow(
      /needs a "time" or a "beat"/,
    );
  });
});

describe("toMidi", () => {
  it("reads numbers and note names", () => {
    expect([
      toMidi(60),
      toMidi("C4"),
      toMidi("A4"),
      toMidi("Bb3"),
      toMidi("F#"),
      toMidi("nope"),
      toMidi(undefined),
    ]).toEqual([60, 60, 69, 58, 66, null, null]);
  });
});

describe("analyzeCalibration", () => {
  const clicks = calibrationSchedule(1, 8);

  it("schedules irregularly spaced clicks", () => {
    expect(clicks).toHaveLength(8);
    const gaps = clicks.slice(1).map((t, i) => t - clicks[i]!);
    expect(new Set(gaps.map((g) => g.toFixed(2))).size).toBeGreaterThan(4);
  });

  it("measures the median delay and rejects outliers", () => {
    const delays = [0.031, 0.029, 0.03, 0.032, 0.03, 0.028, 0.03, 0.2];
    const onsets = clicks.map((c, i) => c + delays[i]!);
    expect(analyzeCalibration(clicks, onsets)).toEqual({
      ok: true,
      latencyMs: 30,
      spreadMs: 1,
      heard: 7,
      clicks: 8,
    });
  });

  it("allows slightly negative residual latency", () => {
    const onsets = clicks.map((c) => c - 0.012);
    expect(analyzeCalibration(clicks, onsets)).toMatchObject({
      ok: true,
      latencyMs: -12,
    });
  });

  it("fails clearly when the clicks weren't heard (e.g. headphones)", () => {
    const result = analyzeCalibration(clicks, [clicks[0]! + 0.03]);
    expect(result).toMatchObject({
      ok: false,
      reason: "not-heard",
      heard: 1,
      clicks: 8,
    });
    expect(result.ok || result.message).toMatch(/headphones/);
    expect(analyzeCalibration(clicks, [])).toMatchObject({
      ok: false,
      reason: "not-heard",
    });
  });

  it("fails when a steady outside sound, not the clicks, was heard", () => {
    // Attacks every 0.5 s, like a metronome in the room (or the test microphone).
    const onsets = Array.from({ length: 20 }, (_, i) => 0.3 + i * 0.5);
    expect(analyzeCalibration(clicks, onsets)).toMatchObject({
      ok: false,
      reason: "inconsistent",
    });
  });

  it("doesn't count one sound for two clicks", () => {
    const close = [1, 1.05, 1.1];
    expect(analyzeCalibration(close, [1.12])).toMatchObject({
      ok: false,
      reason: "not-heard",
      heard: 1,
    });
  });

  it("clamps stored values", () => {
    expect([
      clampLatencyMs(42.4),
      clampLatencyMs(9999),
      clampLatencyMs(-9999),
      clampLatencyMs("x"),
      clampLatencyMs(NaN),
    ]).toEqual([42, 500, -500, 0, 0]);
  });
});

describe("timingWords", () => {
  it("praises a note inside the good window, with no figure", () => {
    expect(timingWords(0)).toBe("You got it");
    expect(timingWords(-35)).toBe("You got it");
    expect(timingWords(29.6, 30)).toBe("You got it");
  });
  it("says how early or late a note further off was", () => {
    expect(timingWords(41.7)).toBe("42 ms late");
    expect(timingWords(-31, 30)).toBe("31 ms early");
  });
});
