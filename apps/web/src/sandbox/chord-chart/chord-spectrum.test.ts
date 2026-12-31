import { describe, expect, it } from "vitest";
import { chordPitches } from "./chord-spectrum";

/** A dB spectrum with harmonic peaks for each MIDI note, as an AnalyserNode would give it. */
function spectrum(notes: number[], binHz = 44_100 / 16_384, bins = 8_192) {
  const amplitude = new Float32Array(bins);
  for (const midi of notes) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    for (let h = 1; h <= 6; h++) {
      const bin = (hz * h) / binHz;
      const i = Math.round(bin);
      if (i + 1 >= bins) break;
      // Spread over neighbouring bins so the peak can be interpolated.
      for (const [d, share] of [
        [-1, 0.4],
        [0, 1],
        [1, 0.4],
      ] as const)
        amplitude[i + d]! += (0.05 / h) * share * (1 - Math.abs(bin - i) * 0.5);
    }
  }
  return Float32Array.from(amplitude, (a) =>
    a > 0 ? 20 * Math.log10(a) : -140,
  );
}

const classes = (midi: number[]) =>
  [...new Set(midi.map((m) => m % 12))].sort((a, b) => a - b);

describe("chordPitches", () => {
  it("hears the notes of a strummed C major, not their overtones", () => {
    expect(
      classes(chordPitches(spectrum([48, 52, 55, 60, 64]), 44_100 / 16_384)),
    ).toEqual([0, 4, 7]);
  });

  it("tells C minor from C major", () => {
    expect(
      classes(chordPitches(spectrum([48, 51, 55, 60, 63]), 44_100 / 16_384)),
    ).toEqual([0, 3, 7]);
  });

  it("hears nothing in silence", () => {
    expect(
      chordPitches(new Float32Array(8_192).fill(-140), 44_100 / 16_384),
    ).toEqual([]);
  });
});
