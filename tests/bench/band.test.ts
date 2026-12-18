/**
 * The full-score bench's reader and grades (tests/bench/roundtrip/band.ts) on the scores themselves: every
 * piece reads, and a score graded against itself is 100 %. No audio, no model. The bench itself:
 * `scripts/heavy.sh npx tsx tests/bench/roundtrip/band-report.ts`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { barTicks, type SongScore } from "../../packages/sdk/src/song/types";
import { BAND_PIECES, bandTruth, gradeBand, instrumentOf, readMidi, type BandTruth } from "./roundtrip/band";

const maybe = BAND_PIECES.find((p) => p.id === "maybe")!;

/** The score Song Studio would write if it heard everything: the tune, the bass and the drums. */
function perfect(truth: BandTruth, change: (score: SongScore) => void = () => {}) {
  const score: SongScore = structuredClone({
    ...truth.score,
    parts: truth.score.parts
      .filter((p) => ["Lead", "Bass", "Drums"].includes(p.name))
      .map(({ name, clef, notes, hits }) => ({ name: name === "Lead" ? "Melody" : name, clef, notes, ...(hits ? { hits } : {}) })),
  });
  change(score);
  const [first, second] = truth.performance.downbeats;
  const bar = barTicks(truth.score.meter);
  return { score, timeOf: (tick: number) => first! + (tick / bar) * (second! - first!) };
}

describe("the full-score bench", () => {
  it("reads a MIDI file's tracks, tempo and drum kit", () => {
    const file = readMidi(readFileSync(new URL(`./roundtrip/scores/${maybe.file}`, import.meta.url)));
    expect(file.ppq).toBe(960);
    expect(file.tracks.map((t) => t.channel)).toEqual([1, 2, 3, 10]);
    expect(Math.round(file.tempos[0]!.bpm)).toBe(155);
    expect(file.tracks.every((t) => t.notes.every((n) => n.length > 0 && n.velocity > 0))).toBe(true);
  });

  it("turns every piece into a score with a tune, a bass and drums", () => {
    for (const piece of BAND_PIECES) {
      const truth = bandTruth(piece);
      expect(truth.score.bars, piece.id).toBeGreaterThan(16);
      expect(truth.melody.length, piece.id).toBeGreaterThan(50);
      expect(truth.bass.length, piece.id).toBeGreaterThan(50);
      const drums = truth.score.parts.find((p) => p.clef === "percussion")!;
      expect(new Set(drums.hits!.flatMap((h) => h.drums)), piece.id).toEqual(new Set(["kick", "snare", "hat"]));
      // Every note inside the bars kept, and bar 1 on a true bar line.
      const end = truth.score.bars * barTicks(truth.score.meter);
      for (const part of truth.score.parts)
        for (const n of part.notes) expect(n.start >= -truth.score.pickup && n.start < end, `${piece.id} ${part.name}`).toBe(true);
      expect(truth.performance.downbeats.length).toBe(truth.score.bars + 1);
    }
    const truth = bandTruth(maybe);
    expect([truth.score.bars, truth.score.tempo, truth.score.pickup, truth.score.key?.name]).toEqual([56, 155, 24, "A minor"]);
    expect(truth.staves).toEqual({ all: 4, written: 3 });
  });

  it("grades a score against itself as 100 %, and catches drums a sixteenth late", () => {
    const truth = bandTruth(maybe);
    const same = gradeBand(truth, perfect(truth));
    expect([same.melody.same, same.bass.same, same.drums!.exact, same.overall]).toEqual([1, 1, 1, 1]);
    expect([same.tempo.verdict, same.meter.right, same.key.right, same.barLines]).toEqual(["right", true, true, 1]);
    const late = gradeBand(
      truth,
      perfect(truth, (score) => {
        for (const hit of score.parts.find((p) => p.clef === "percussion")!.hits!) hit.start += 3;
      }),
    );
    expect(late.drums!.exact).toBeLessThan(0.5);
    expect(late.drums!.near).toBeGreaterThan(0.95);
    // No drum part written at all: nothing for the drums, and the score is the other two lines.
    const none = gradeBand(truth, perfect(truth, (score) => void score.parts.pop()));
    expect([none.drums!.exact, none.overall]).toEqual([0, 1]);
    // Where the drums are attempted (a separated song), a missing part counts as nothing heard.
    const missed = gradeBand(truth, perfect(truth, (score) => void score.parts.pop()), { drumsExpected: true });
    expect(missed.overall).toBeCloseTo(2 / 3);
  });

  it("names a recorded instrument for every General MIDI program", () => {
    for (let program = 0; program < 128; program++) expect(instrumentOf(program)).toMatch(/^[a-z-]+$/);
    expect([instrumentOf(0), instrumentOf(25), instrumentOf(34), instrumentOf(56), instrumentOf(73)]).toEqual(["piano", "steel-guitar", "electric-bass", "trumpet", "flute"]);
  });
});
