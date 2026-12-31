import { chordChart } from "../../../../../packages/sdk/src/recordings/chord-beats";
import { chordTimeline } from "../../../../../packages/sdk/src/recordings/chord-timeline";
import { describe, expect, it } from "vitest";
import {
  AnalysisError,
  analyseChords,
  estimateTuning,
  track,
} from "./chord-features";
import { SYNCOPATED_120 } from "./chord-features.fixture";

const RATE = 22_050;

/** A strummed loop: each chord's notes as decaying harmonic tones, a chord a bar at `bpm`, struck on every beat. */
function strum(
  chords: number[][],
  { bpm = 92, bars = 8, cents = 0 } = {},
): Float32Array {
  const beat = 60 / bpm;
  const out = new Float32Array(Math.ceil((0.5 + bars * 4 * beat + 1) * RATE));
  for (let b = 0; b < bars * 4; b++) {
    const chord = chords[Math.floor(b / 4) % chords.length]!;
    const start = Math.round((0.5 + b * beat) * RATE);
    chord.forEach((midi, string) => {
      const hz = 440 * 2 ** ((midi - 69 + cents / 100) / 12);
      const offset = start + Math.round(string * 0.01 * RATE);
      for (let i = 0; i < beat * RATE && offset + i < out.length; i++) {
        const t = i / RATE;
        const env = Math.min(1, t * 400) * Math.exp(-4 * t);
        let v = 0;
        for (let h = 1; h <= 5; h++)
          v += 0.6 ** (h - 1) * Math.sin(2 * Math.PI * hz * h * t);
        out[offset + i]! += 0.05 * env * v;
      }
    });
  }
  return out;
}

const C = [48, 55, 60, 64, 67];
const G = [43, 50, 55, 59, 62];
const Am = [45, 52, 57, 60, 64];
const F = [41, 48, 53, 57, 60];

describe("the chord analysis (lab.media.analyze)", () => {
  it("finds the tempo, the beats, the chords and the key of a C–G–Am–F loop at 92 BPM", async () => {
    const analysis = await analyseChords(strum([C, G, Am, F]), RATE);
    expect(Math.abs(analysis.tempo - 92)).toBeLessThanOrEqual(2);
    expect(Math.abs(analysis.tuning)).toBeLessThan(5);
    const texts = chordTimeline(analysis).map((item) => item.text);
    expect(texts.slice(0, 8)).toEqual([
      "C",
      "G",
      "Am",
      "F",
      "C",
      "G",
      "Am",
      "F",
    ]);
    const chart = chordChart(analysis);
    expect(chart.key?.name).toBe("C major");
    expect(chart.bars.slice(0, 4).map((bar) => bar.chords[0]!.text)).toEqual([
      "C",
      "G",
      "Am",
      "F",
    ]);
    expect(chart.text.split("\n")[0]).toBe("| C | G | Am | F |");
  });

  it("hears the sixth of Gm6 and the ninth of Cadd9 in the middle of the range, and names them", async () => {
    // G2 Bb2 D3 G3 Bb3 E4, and C3 E3 G3 C4 D4 E4: as a guitar voices them.
    const Gm6 = [43, 46, 50, 55, 58, 64];
    const Cadd9 = [48, 52, 55, 60, 62, 64];
    const D7 = [50, 54, 57, 60, 66];
    const analysis = await analyseChords(
      strum([Gm6, Gm6, Cadd9, D7], { bpm: 100, bars: 8 }),
      RATE,
    );
    expect(analysis.middle).toHaveLength(analysis.beats.length);
    const chart = chordChart(analysis);
    expect(chart.text.split("\n")[0]).toBe("| Gm6 | Gm6 | Cadd9 | D7 |");
    // The plain loop keeps its plain names: an overtone is not a ninth.
    const plain = chordChart(await analyseChords(strum([C, G, Am, F]), RATE));
    expect(plain.text.split("\n")[0]).toBe("| C | G | Am | F |");
  });

  it("finds 120, not 126, under a syncopated guitar played to a click", () => {
    const { beats, period } = track(
      Float32Array.from(SYNCOPATED_120.onset),
      SYNCOPATED_120.rate,
    );
    expect((60 * SYNCOPATED_120.rate) / period).toBeCloseTo(120, 0);
    // 36.3 seconds at 120 is 72 or 73 beats; the wrong tempo squeezed in more.
    expect(beats.length).toBeGreaterThanOrEqual(72);
    expect(beats.length).toBeLessThanOrEqual(74);
  });

  it("names the chords of a guitar tuned 35 cents flat", async () => {
    const samples = strum([C, G, Am, F], { cents: -35 });
    expect(estimateTuning(samples, RATE)).toBeCloseTo(-35, -1);
    const analysis = await analyseChords(samples, RATE);
    expect(
      chordTimeline(analysis)
        .slice(0, 4)
        .map((item) => item.text),
    ).toEqual(["C", "G", "Am", "F"]);
  });

  it("puts times in the file's timeline, reports progress, and can be stopped", async () => {
    const progress: number[] = [];
    const analysis = await analyseChords(strum([C, G]), RATE, {
      offset: 30,
      onProgress: (fraction) => progress.push(fraction),
    });
    expect(analysis.beats[0]).toBeGreaterThanOrEqual(30);
    expect(analysis.offset).toBe(30);
    expect(progress.at(-1)).toBe(1);
    const controller = new AbortController();
    controller.abort();
    await expect(
      analyseChords(strum([C, G]), RATE, { signal: controller.signal }),
    ).rejects.toThrow("Cancelled");
  });

  it("says so when a passage is too short or too quiet", async () => {
    await expect(
      analyseChords(new Float32Array(RATE * 3), RATE),
    ).rejects.toThrow("under 4 seconds");
    const quiet = strum([C, G]).map((v) => v / 200);
    await expect(analyseChords(quiet, RATE)).rejects.toBeInstanceOf(
      AnalysisError,
    );
  });
});
