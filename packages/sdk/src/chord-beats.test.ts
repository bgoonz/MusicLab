import type { ChordAnalysis } from "@practice-lab/protocol";
import { describe, expect, it } from "vitest";
import { chordChart, decodeBeats, estimateKey } from "./chord-beats";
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

  it("leaves silence out and still reads notes the old way", () => {
    expect(chordTimeline(analysis([], 6))).toEqual([]);
    expect(chordTimeline([])).toEqual([]);
  });
});
