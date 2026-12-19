import type { ChordAnalysis } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { chordChart, decodeBeats, estimateKey } from "./chord-beats";
import { GM6_GUITAR } from "./chord-beats.fixture";
import { chordTimeline } from "./chord-timeline";

/** Pitch classes as a beat's chroma. */
const pcs = (...on: number[]) =>
  Array.from({ length: 12 }, (_, i) => (on.includes(i) ? 1 : 0.02));

/** An analysis of one chord (pitch classes, bass) a beat at 120 BPM, after `lead` quiet beats. */
function analysis(beats: [number[], number][], lead = 0): ChordAnalysis {
  const all = [...Array.from({ length: lead }, () => null), ...beats];
  return {
    seconds: all.length * 0.5,
    offset: 0,
    tuning: 0,
    tempo: 120,
    beats: all.map((_, i) => i * 0.5),
    chroma: all.map((b) => (b ? pcs(...b[0]) : pcs())),
    bass: all.map((b) => (b ? pcs(b[1]) : pcs())),
    energy: all.map((b) => (b ? 0.8 : 0)),
  };
}

const bar = (tones: number[], bass: number) =>
  Array.from({ length: 4 }, () => [tones, bass] as [number[], number]);
const C: [number[], number] = [[0, 4, 7], 0];
const G: [number[], number] = [[7, 11, 2], 7];
const Am: [number[], number] = [[9, 0, 4], 9];
const F: [number[], number] = [[5, 9, 0], 5];

describe("chords from a beat analysis", () => {
  it("names a chord a bar, on the beats, with the key", () => {
    const a = analysis(
      [...bar(...C), ...bar(...G), ...bar(...Am), ...bar(...F)],
      2,
    );
    const chords = chordTimeline(a);
    expect(chords.map((c) => c.text)).toEqual(["C", "G", "Am", "F"]);
    expect(chords[1]).toMatchObject({ time: 3, end: 5, beat: 6, beats: 4 });
    expect(estimateKey(a)?.name).toBe("C major");
    const chart = chordChart(a);
    expect(chart.bars).toHaveLength(4);
    expect(chart.text).toBe("| C | G | Am | F |");
    expect(chart.tempo).toBe(120);
    const up = chordChart(a, { transpose: 2 });
    expect(up.text).toBe("| D | A | Bm | G |");
    expect(up.key?.name).toBe("D major");
  });

  it("splits a bar that changes on the half bar, and holds through one odd beat", () => {
    const a = analysis([C, C, G, G, Am, Am, [[9, 0, 5], 9], Am, F, F, F, F]);
    expect(chordChart(a).text).toBe("| C G | Am | F |");
  });

  it("gives the runner-up where it's unsure, and a slash chord for a clear inversion", () => {
    // Both thirds over G (Bb and B): G or Gm?
    const unsure = analysis(
      Array.from(
        { length: 8 },
        () => [[7, 10, 11, 2], 7] as [number[], number],
      ),
    );
    const [only] = decodeBeats(unsure).chords;
    expect(only!.confidence).toBeLessThan(0.5);
    expect([only!.text, only!.alternative].sort()).toEqual(["G", "Gm"]);
    expect(chordChart(unsure).bars[0]!.chords[0]).toEqual({
      text: only!.text,
      alternative: only!.alternative,
    });
    const inverted = analysis(
      Array.from({ length: 8 }, () => [[0, 4, 7], 4] as [number[], number]),
    );
    expect(chordTimeline(inverted)[0]!.text).toBe("C/E");
  });

  describe("sixths, ninths and diminished sevenths", () => {
    /** The same analysis as the app hears it since 19 December 2026: with the middle of the range too. */
    const heard = (beats: [number[], number][]) => {
      const a = analysis(beats);
      return { ...a, middle: a.chroma };
    };
    const times = (count: number, tones: number[], bass: number) =>
      Array.from({ length: count }, () => [tones, bass] as [number[], number]);
    const names = (a: ChordAnalysis) => chordTimeline(a).map((c) => c.text);

    it("names the sixth that rings through a chord: Gm6, not Gm (Bryan's recording, 19 December)", () => {
      // G Bb D E over G, then Cm with its ninth, D, and F#dim7 for half a bar.
      const a = heard([
        ...times(8, [7, 10, 2, 4], 7),
        ...times(8, [0, 3, 7, 2], 0),
        ...times(6, [2, 6, 9], 2),
        ...times(2, [6, 9, 0, 3], 6),
        ...times(8, [7, 10, 2, 4], 7),
      ]);
      expect(names(a)).toEqual(["Gm6", "Cm(add9)", "D", "F#dim7", "Gm6"]);
      expect(chordTimeline(a)[0]).toMatchObject({ root: 7, quality: "m6" });
      expect(estimateKey(a)?.name).toBe("G minor");
      expect(chordChart(a, { transpose: 2 }).text).toBe(
        "| Am6 | Am6 | Dm(add9) | Dm(add9) |\n| E | E G#dim7 | Am6 | Am6 |",
      );
    });

    it("writes the chart of that recording as it was played", () => {
      const chart = chordChart(GM6_GUITAR);
      expect(chart.key?.name).toBe("G minor");
      expect(chart.tempo).toBe(120);
      expect(chart.text).toBe(
        [
          "| Gm6 | Gm6 | Cm(add9) | Cm(add9) |",
          "| D | D Bb | Gm6 | Gm6 |",
          "| Gm6 | Gm6 | Cm7 | Cm7 |",
          "| Ebmaj7 | Ebmaj7 | D | F#dim7 Gm6 |",
          "| Gm6 | Gm6 |",
        ].join("\n"),
      );
      // Before: | Gm | Gm | Cm | Cm | D | D | Gm | Gm | Gm | Gm | Gm C | Cm7 | Cm7 Eb | Ebmaj7 | Gm D | D Gbdim | G | Gm |
      const { middle: _, ...older } = GM6_GUITAR;
      expect(chordChart(older).text).not.toContain("6");
    });

    it("names major sixths, added ninths, ninths and major ninths", () => {
      const a = heard([
        ...times(4, [0, 4, 7, 9], 0),
        ...times(4, [5, 9, 0, 7], 5),
        ...times(4, [7, 11, 2, 5, 9], 7),
        ...times(4, [0, 4, 7, 11, 2], 0),
        ...times(4, [9, 0, 4, 7, 11], 9),
        ...times(4, [2, 7, 9, 0], 2),
      ]);
      expect(names(a)).toEqual(["C6", "Fadd9", "G9", "Cmaj9", "Am9", "D7sus4"]);
    });

    it("splits a chord where its colour changes: C for a bar, then C6", () => {
      const a = heard([...times(4, [0, 4, 7], 0), ...times(4, [0, 4, 7, 9], 0)]);
      expect(names(a)).toEqual(["C", "C6"]);
      expect(chordChart(a).text).toBe("| C | C6 |");
    });

    it("keeps a bass note before the strum in the chord: one Gm6, not Gm then Gm6", () => {
      const bassAlone: [number[], number] = [[7], 7];
      const gm6: [number[], number] = [[7, 10, 2, 4], 7];
      const a = heard([bassAlone, gm6, gm6, gm6, bassAlone, gm6, gm6, gm6]);
      expect(names(a)).toEqual(["Gm6"]);
    });

    it("leaves a plain chord plain under a passing note, a tune that moves, or a single beat of colour", () => {
      const c: [number[], number] = [[0, 4, 7], 0];
      // One beat in four with the sixth: a passing note.
      expect(names(heard([c, c, [[0, 4, 7, 9], 0], c]))).toEqual(["C"]);
      // The sixth through the bar, with the fourth and the ninth beside it: a tune over the chord.
      expect(
        names(
          heard([
            [[0, 4, 7, 9], 0],
            [[0, 4, 7, 9, 5], 0],
            [[0, 4, 7, 9, 2], 0],
            [[0, 4, 7, 9, 5], 0],
          ]),
        ),
      ).toEqual(["C"]);
    });

    it("keeps plain names for an analysis from an older app, which has no middle", () => {
      expect(names(analysis(times(8, [7, 10, 2, 4], 7)))).toEqual(["Gm"]);
    });

    it("reads a minor seventh over its own third as the sixth chord on that bass: Am7 over C is C6", () => {
      expect(names(heard(times(8, [9, 0, 4, 7], 0)))).toEqual(["C6"]);
      expect(names(heard(times(8, [4, 7, 10, 2], 7)))).toEqual(["Gm6"]);
    });
  });

  describe("spelling", () => {
    const loop = (chords: [number[], number][]) =>
      chordChart(analysis(chords.flatMap((c) => bar(...c)))).text;

    it("writes sharp keys with sharps: C#m and G#m in E major, not Dbm and Abm", () => {
      const text = loop([
        [[4, 8, 11], 4],
        [[11, 3, 6], 11],
        [[1, 4, 8], 1],
        [[9, 1, 4], 9],
        [[8, 11, 3], 8],
        [[9, 1, 4], 9],
        [[11, 3, 6], 11],
        [[4, 8, 11], 4],
      ]);
      expect(text).toBe("| E | B | C#m | A |\n| G#m | A | B | E |");
    });

    it("writes a minor key's raised notes on their own letters: D and F#dim in G minor, A and C#dim in D minor", () => {
      expect(
        loop([
          [[7, 10, 2], 7],
          [[0, 3, 7], 0],
          [[6, 9, 0], 6],
          [[2, 6, 9], 2],
          [[7, 10, 2], 7],
          [[3, 7, 10], 3],
          [[2, 6, 9], 6],
          [[7, 10, 2], 7],
        ]),
      ).toBe("| Gm | Cm | F#dim | D |\n| Gm | Eb | D/F# | Gm |");
      expect(
        loop([
          [[2, 5, 9], 2],
          [[7, 10, 2], 7],
          [[1, 4, 7], 1],
          [[2, 5, 9], 2],
          [[10, 2, 5], 10],
          [[9, 1, 4], 9],
          [[2, 5, 9], 2],
          [[2, 5, 9], 2],
        ]),
      ).toBe("| Dm | Gm | C#dim | Dm |\n| Bb | A | Dm | Dm |");
    });

    it("names C# minor and G# minor as they are written", () => {
      const key = (tonic: number) =>
        estimateKey(
          analysis([
            ...bar([tonic, (tonic + 3) % 12, (tonic + 7) % 12], tonic),
            ...bar([(tonic + 5) % 12, (tonic + 8) % 12, tonic], (tonic + 5) % 12),
            ...bar([(tonic + 7) % 12, (tonic + 11) % 12, (tonic + 2) % 12], (tonic + 7) % 12),
            ...bar([tonic, (tonic + 3) % 12, (tonic + 7) % 12], tonic),
          ]),
        )?.name;
      expect(key(1)).toBe("C# minor");
      expect(key(8)).toBe("G# minor");
    });

    it("writes a passing diminished chord below the note it leads to: C#dim to Dm in C", () => {
      expect(
        loop([
          [[0, 4, 7], 0],
          [[1, 4, 7], 1],
          [[2, 5, 9], 2],
          [[7, 11, 2], 7],
          [[0, 4, 7], 0],
          [[8, 11, 2], 8],
          [[9, 0, 4], 9],
          [[7, 11, 2], 7],
        ]),
      ).toBe("| C | C#dim | Dm | G |\n| C | G#dim | Am | G |");
    });
  });

  it("leaves silence out and still reads notes the old way", () => {
    expect(chordTimeline(analysis([], 6))).toEqual([]);
    expect(chordTimeline([])).toEqual([]);
  });
});
