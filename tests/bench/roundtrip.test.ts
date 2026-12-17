/**
 * The round-trip bench's measures (tests/bench/roundtrip/metrics.ts) on tiny hand-made scores: a score
 * against itself is 100 %, and a shifted, halved or octave-wrong score is caught. No audio, no model.
 * The bench itself: `npx tsx tests/bench/roundtrip/report.ts`.
 */
import { describe, expect, it } from "vitest";
import type { SongScore } from "../../packages/sdk/src/song/types";
import { PIECES, truthOf } from "./roundtrip/corpus";
import {
  barLines,
  keyRight,
  meterRight,
  notation,
  noteF,
  piecesOf,
  readability,
  scoreText,
  tempoVerdict,
} from "./roundtrip/metrics";
import { fromSixteenths } from "./roundtrip/writer";

/** C D E F | G (half) G (half), 4/4 at 120. */
const tune = (notes: [number, number, number][], extra: Partial<SongScore> = {}): SongScore => ({
  title: "t",
  key: { tonic: 0, mode: "major", name: "C major", confidence: 1 },
  tempo: 120,
  meter: { beats: 4, beatType: 4 },
  pickup: 0,
  bars: 2,
  parts: [{ name: "Melody", clef: "treble", notes: notes.map(([start, length, midi]) => ({ start, length, midi })) }],
  chords: [],
  sections: [],
  ...extra,
});
const TRUE = tune([
  [0, 12, 60],
  [12, 12, 62],
  [24, 12, 64],
  [36, 12, 65],
  [48, 24, 67],
  [72, 24, 67],
]);

describe("notation", () => {
  it("gives 100 % for the same score", () => {
    const n = notation(TRUE, TRUE);
    expect(n.same.f).toBe(1);
    expect([n.pitch, n.position, n.length, n.all]).toEqual([1, 1, 1, 1]);
    expect([n.extra, n.missing]).toEqual([0, 0]);
  });

  it("lines up a score written a whole bar late", () => {
    const late = tune(TRUE.parts[0]!.notes.map((x) => [x.start + 48, x.length, x.midi]), { bars: 3 });
    const n = notation(TRUE, late);
    expect(n.shiftBars).toBe(-1);
    expect(n.same.f).toBe(1);
  });

  it("catches a score shifted by a beat or by a sixteenth", () => {
    const beat = notation(TRUE, tune(TRUE.parts[0]!.notes.map((x) => [x.start + 12, x.length, x.midi])));
    expect(beat.pitch).toBe(1);
    expect(beat.position).toBe(0);
    expect(beat.same.f).toBe(0);
    const six = notation(TRUE, tune(TRUE.parts[0]!.notes.map((x) => [x.start + 3, x.length, x.midi])));
    expect(six.pitch).toBe(1);
    expect(six.position).toBe(0);
    expect(six.same.f).toBe(0);
  });

  it("catches a score in halved values (double tempo read as half)", () => {
    const halved = tune(TRUE.parts[0]!.notes.map((x) => [x.start / 2, x.length / 2, x.midi]), { tempo: 60 });
    const n = notation(TRUE, halved);
    expect(n.all).toBeLessThan(0.4);
    expect(n.same.f).toBeLessThan(0.4);
    expect(tempoVerdict(60, 120)).toBe("half");
    expect(tempoVerdict(240, 120)).toBe("double");
    expect(tempoVerdict(123, 120)).toBe("right");
  });

  it("counts octave errors, extra and missing notes", () => {
    const notes = TRUE.parts[0]!.notes.map((x): [number, number, number] => [x.start, x.length, x.midi]);
    notes[1]![2] += 12;
    notes.splice(5, 1);
    notes.push([6, 6, 70]);
    const n = notation(TRUE, tune(notes));
    expect(n.pairs.filter((p) => p.octave)).toHaveLength(1);
    expect(n.missing).toBe(1);
    expect(n.extra).toBe(1);
    expect(n.all).toBeCloseTo(4 / 6);
    expect(n.same.precision).toBeCloseTo(4 / 6);
  });

  it("a wrong length only", () => {
    const n = notation(TRUE, tune(TRUE.parts[0]!.notes.map((x) => [x.start, x.length === 24 ? 21 : x.length, x.midi])));
    expect(n.position).toBe(1);
    expect(n.length).toBeCloseTo(4 / 6);
  });
});

describe("notes in seconds (mir_eval)", () => {
  const ref = [
    { midi: 60, time: 1, duration: 0.5 },
    { midi: 62, time: 1.5, duration: 0.5 },
    { midi: 64, time: 2, duration: 1 },
  ];
  it("is 1 for the same notes and tolerates 50 ms", () => {
    expect(noteF(ref, ref).f).toBe(1);
    expect(noteF(ref.map((n) => ({ ...n, time: n.time + 0.04 })), ref).f).toBe(1);
    expect(noteF(ref.map((n) => ({ ...n, time: n.time + 0.06 })), ref).f).toBe(0);
  });
  it("checks offsets within 20 % or 50 ms", () => {
    const short = ref.map((n) => ({ ...n, duration: n.duration * 0.7 }));
    expect(noteF(short, ref).f).toBe(1);
    expect(noteF(short, ref, { offsets: true }).f).toBe(0);
    expect(noteF(ref.map((n) => ({ ...n, duration: n.duration * 0.85 })), ref, { offsets: true }).f).toBe(1);
  });
  it("matches one to one, and pitch classes with octaves", () => {
    const twice = [...ref, ...ref];
    expect(noteF(twice, ref).precision).toBe(0.5);
    const up = ref.map((n) => ({ ...n, midi: n.midi + 12 }));
    expect(noteF(up, ref).f).toBe(0);
    expect(noteF(up, ref, { octaves: true }).f).toBe(1);
  });
});

describe("meter, key, bar lines, readability", () => {
  it("compares meter and key", () => {
    expect(meterRight({ beats: 6, beatType: 8 }, { beats: 3, beatType: 4 })).toBe(false);
    expect(keyRight(TRUE.key, { tonic: 0, mode: "minor", name: "C minor", confidence: 1 })).toBe(false);
    expect(keyRight(null, TRUE.key)).toBe(false);
  });
  it("finds bar lines in the right phase, and a beat off", () => {
    const down = [0.5, 2.5, 4.5];
    expect(barLines(TRUE, (t) => 0.5 + t / 24, down).phaseRight).toBe(true);
    expect(barLines(TRUE, (t) => 1 + t / 24, down).phaseRight).toBe(false);
  });
  it("counts ties and tiny rests", () => {
    expect(piecesOf(0, 12, TRUE.meter)).toBe(1);
    expect(piecesOf(36, 24, TRUE.meter)).toBe(2); // across the bar line
    expect(piecesOf(0, 15, TRUE.meter)).toBe(2); // a quarter tied to a sixteenth
    expect(readability(TRUE).ties).toBe(0);
    const choppy = tune([
      [0, 9, 60],
      [12, 12, 62],
      [24, 30, 64],
    ]);
    const r = readability(choppy);
    expect(r.tinyRests).toBe(1);
    expect(r.ties).toBe(1);
  });
  it("writes bars as text", () => {
    expect(scoreText(TRUE, { count: 2 })).toContain("| C4 q  D4 q  E4 q  F4 q | G4 h  G4 h |");
  });
});

describe("corpus and adapter", () => {
  it("every piece reads, with notes on the grid and a third held out", () => {
    for (const piece of PIECES) {
      const t = truthOf(piece);
      expect(t.scored.length, piece.id).toBeGreaterThan(0);
      expect(notation(t.score, t.score, { truthParts: t.scored, writtenParts: t.scored }).same.f, piece.id).toBe(1);
    }
    const held = PIECES.filter((p) => p.heldOut).length;
    expect(held / PIECES.length).toBeGreaterThan(0.25);
  });
  it("converts the old writer's sixteenths to ticks", () => {
    const s = fromSixteenths({
      title: "x",
      key: null,
      tempo: 100,
      bars: 1,
      parts: [{ name: "Melody", clef: "treble", notes: [{ start: 4, length: 2, midi: 60 }] }],
      chords: [{ start: 8, text: "C" }],
    });
    expect(s.parts[0]!.notes[0]).toEqual({ start: 12, length: 6, midi: 60 });
    expect(s.chords[0]!.start).toBe(24);
    expect(s.meter).toEqual({ beats: 4, beatType: 4 });
  });
});
