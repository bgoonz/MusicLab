import { describe, expect, it } from "vitest";
import {
  HOP,
  LEAD,
  WINDOW,
  leavesOneOver,
  modelPieces,
  pieceSamples,
  rowCount,
  windowCount,
} from "./model-pieces";

/**
 * The library's evaluateModel (inference.js), with a stand-in for the model: each window answers 142 rows
 * that depend on every sample in it, so a window with different samples gives different rows.
 */
function library(samples: Float32Array, onRows: (rows: number[]) => void) {
  const padded = new Float32Array(LEAD + samples.length);
  padded.set(samples, LEAD);
  const count = Math.ceil(padded.length / HOP);
  const wanted = Math.floor(samples.length * (86 / 22_050));
  let made = 0;
  for (let i = 0; i < count; i++) {
    const window = new Float32Array(WINDOW);
    window.set(
      padded.subarray(i * HOP, Math.min(padded.length, i * HOP + WINDOW)),
    );
    let sum = 0;
    for (let k = 0; k < window.length; k++)
      sum = (sum * 31 + window[k]! * (k + 1)) % 1_000_003;
    let rows = Array.from({ length: 142 }, (_, r) => sum * 1000 + r);
    if (made >= wanted) continue;
    if (rows.length + made >= wanted) rows = rows.slice(0, wanted - made);
    made += 142;
    onRows(rows);
  }
}

/** The windows the library cut on its way: the count it can't do must never come up. */
let cut: number[] = [];

/** The same recording a stretch at a time, as transcribe-worker.ts hears it. */
function inPieces(samples: Float32Array, windows: number) {
  const rows: number[] = [];
  const cap = rowCount(samples.length);
  for (const piece of modelPieces(samples.length, windows)) {
    let seen = 0;
    let kept = 0;
    const handed = pieceSamples(samples, piece);
    cut.push(windowCount(handed.length));
    library(handed, (some) => {
      if (seen++ < piece.skip || kept >= piece.take) return;
      kept++;
      rows.push(...some.slice(0, Math.max(0, cap - rows.length)));
    });
  }
  return rows;
}

describe("a recording for the model, as its library can take it", () => {
  const song = (seconds: number) => {
    const samples = new Float32Array(Math.round(seconds * 22_050));
    for (let i = 0; i < samples.length; i++)
      samples[i] = Math.sin(i * 0.37) + ((i * 7919) % 101) / 101;
    return samples;
  };

  it("leaves a recording the model takes whole as one stretch, the very same samples", () => {
    const samples = song(42);
    const pieces = modelPieces(samples.length);
    expect(pieces).toEqual([
      {
        from: 0,
        to: samples.length,
        pad: 0,
        skip: 0,
        take: windowCount(samples.length),
      },
    ]);
    expect(pieceSamples(samples, pieces[0]!)).toBe(samples);
    expect(modelPieces(0)).toEqual([
      { from: 0, to: 0, pad: 0, skip: 0, take: 0 },
    ]);
    // One window alone is no trouble: a short take goes as it is.
    expect(modelPieces(22_050).map((piece) => piece.pad)).toEqual([0]);
  });

  it("puts a window of silence after a recording the library can't cut: one window over after sixteens", () => {
    // The lengths that got no notes: 26.9 s (17 windows), 53.1 s (33), 3 min 30 (129).
    for (const windows of [17, 33, 49, 65, 81, 97, 113, 129, 145, 209]) {
      expect(leavesOneOver(windows)).toBe(true);
      const samples = Math.round((windows - 0.5) * HOP - LEAD);
      expect(windowCount(samples)).toBe(windows);
      for (const piece of modelPieces(samples)) {
        const handed = windowCount(piece.to - piece.from + piece.pad);
        expect(leavesOneOver(handed), `${windows} windows`).toBe(false);
      }
    }
    for (const windows of [1, 2, 16, 18, 32, 34, 128, 130])
      expect(leavesOneOver(windows)).toBe(false);
    // 26.887 seconds, one of them: the samples as they were, then 36 164 of silence.
    const samples = song(26.887);
    const [piece] = modelPieces(samples.length);
    expect(piece).toMatchObject({
      from: 0,
      to: samples.length,
      pad: HOP,
      skip: 0,
      take: 17,
    });
    const handed = pieceSamples(samples, piece!);
    expect(handed).toHaveLength(samples.length + HOP);
    expect(handed.subarray(0, samples.length)).toEqual(samples);
    expect(handed.subarray(samples.length).every((x) => x === 0)).toBe(true);
  });

  it("cuts a long one into stretches of at most 40 windows, each with a window to spare either side", () => {
    const samples = 22_050 * 360;
    const pieces = modelPieces(samples);
    expect(pieces.length).toBeGreaterThan(4);
    expect(pieces.reduce((sum, piece) => sum + piece.take, 0)).toBe(
      windowCount(samples),
    );
    for (const piece of pieces) {
      expect(piece.take).toBeLessThanOrEqual(40);
      // Under 75 seconds a stretch, as long as the songs every browser test hears.
      expect(piece.to - piece.from).toBeLessThan(22_050 * 75);
    }
    expect(pieces.at(-1)!.to).toBe(samples);
  });

  it("answers the same rows as the whole recording in one go", () => {
    cut = [];
    // Lengths on and around the stretches' edges, with stretches of 3 windows to keep the test quick,
    // and the lengths that leave one window over (26.887 and 53.129 seconds), as one stretch and as many.
    for (const seconds of [
      1, 4.9, 5, 9.84, 11.5, 13.12, 14.7, 16.401, 23, 26.887, 31.7, 53.129,
    ]) {
      const samples = song(seconds);
      const whole: number[] = [];
      library(samples, (rows) => whole.push(...rows));
      expect(whole).toHaveLength(rowCount(samples.length));
      expect(inPieces(samples, 3), `${seconds} s`).toEqual(whole);
      expect(inPieces(samples, 40), `${seconds} s whole`).toEqual(whole);
      expect(inPieces(samples, 16), `${seconds} s in sixteens`).toEqual(whole);
    }
    expect(cut.some(leavesOneOver)).toBe(false);
    // And at the size the app uses: a song of four and a half minutes.
    const samples = song(270);
    const whole: number[] = [];
    library(samples, (rows) => whole.push(...rows));
    expect(modelPieces(samples.length).length).toBeGreaterThan(3);
    expect(inPieces(samples, 40)).toEqual(whole);
  });
});
