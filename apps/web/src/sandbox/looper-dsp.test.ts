import { describe, expect, it } from "vitest";
import {
  cancelBleed,
  gateSilence,
  levels,
  playingSpan,
  solveToeplitz,
} from "./looper-dsp";

const RATE = 16_000;

/** A repeatable random number generator, so a test measures the same thing every run. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32 - 0.5;
  };
}

/** A note with harmonics and a pluck's envelope. */
function note(
  out: Float64Array,
  at: number,
  seconds: number,
  hz: number,
  level: number,
  vibrato = 0,
) {
  const start = Math.round(at * RATE);
  const length = Math.round(seconds * RATE);
  for (let i = 0; i < length && start + i < out.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, i / 40) * Math.exp(-t * 3);
    const f = hz * (1 + vibrato * Math.sin(2 * Math.PI * 5.5 * t));
    let v = 0;
    for (let k = 1; k <= 4; k++) v += Math.sin(2 * Math.PI * f * k * t) / k;
    out[start + i] = out[start + i]! + level * env * v;
  }
}

/** The loop: two bars of a bass line and a chord on each beat, with a noisy hit on each beat. */
function loop(seconds = 2) {
  const x = new Float64Array(Math.round(seconds * RATE));
  const r = random(7);
  const beats = seconds * 2;
  const roots = [110, 146.8, 164.8, 130.8];
  for (let b = 0; b < beats; b++) {
    note(x, b * 0.5, 0.45, roots[b % 4]!, 0.25);
    note(x, b * 0.5, 0.4, roots[b % 4]! * 2.5, 0.12);
    const hit = Math.round(b * 0.5 * RATE);
    for (let i = 0; i < 400; i++)
      x[hit + i] = x[hit + i]! + r() * 0.5 * Math.exp(-i / 80);
  }
  return x;
}

/**
 * A made-up phone speaker in a room: the direct sound a few samples after the calibrated alignment,
 * early reflections within 25 ms, and a reverberant tail out to 150 ms (beyond what the fit reaches).
 */
function room(level = 0.3) {
  const r = random(11);
  const h = new Float64Array(Math.round(0.15 * RATE));
  h[3] = level;
  h[4] = level * 0.4;
  h[70] = level * 0.25;
  h[190] = -level * 0.18;
  h[350] = level * 0.12;
  for (let i = 400; i < h.length; i++)
    h[i] = level * 0.08 * r() * Math.exp(-(i - 400) / 600);
  return h;
}

/** What the microphone hears of the loop: its echo, wrapped round (the loop repeats). */
function echoOf(x: Float64Array, h: Float64Array) {
  const n = x.length;
  const e = new Float64Array(n);
  for (let j = 0; j < h.length; j++) {
    const g = h[j]!;
    if (!g) continue;
    for (let i = 0; i < n; i++) e[i] = e[i]! + g * x[(i - j + n * 8) % n]!;
  }
  return e;
}

const power = (v: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i]! * v[i]!;
  return s;
};
const db = (a: number, b: number) => 10 * Math.log10(a / Math.max(1e-30, b));

/**
 * Measure one case: the take is the echo, the musician's playing and a little noise. Bleed removed
 * is how much smaller the error from the ideal take (everything but the echo) became: positive is
 * better; negative would mean the playing itself was cut.
 */
function measure(playing: Float64Array, echoLevel = 0.3) {
  const x = loop(playing.length / RATE);
  const echo = echoOf(x, room(echoLevel));
  const r = random(3);
  const n = x.length;
  const ideal = new Float64Array(n);
  const take = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ideal[i] = playing[i]! + r() * 0.002;
    take[i] = ideal[i]! + echo[i]!;
  }
  const result = cancelBleed(take, Float32Array.from(x), RATE);
  const out = result?.data ?? take;
  const left = new Float64Array(n);
  for (let i = 0; i < n; i++) left[i] = out[i]! - ideal[i]!;
  return {
    result,
    removedDb: db(power(echo), power(left)),
    echoToPlayingDb: db(power(echo), power(playing)),
  };
}

describe("cancelBleed: the loop taken back out of an overdub", () => {
  it("solves a symmetric Toeplitz system", () => {
    const t = [4, 1, 0.5, 0.25];
    const x = [1, -2, 0.5, 3];
    const y = x.map((_, i) =>
      x.reduce((s, v, j) => s + t[Math.abs(i - j)]! * v, 0),
    );
    const solved = solveToeplitz(t, y)!;
    for (let i = 0; i < 4; i++) expect(solved[i]).toBeCloseTo(x[i]!, 9);
  });

  it("removes the bleed while the musician is silent", () => {
    const { result, removedDb } = measure(new Float64Array(2 * RATE));
    console.log(`bleed removed, musician silent: ${removedDb.toFixed(1)} dB`);
    expect(result).not.toBeNull();
    // The reverberant tail beyond 30 ms stays: still well over 15 dB.
    expect(removedDb).toBeGreaterThan(15);
  });

  /** A melody in the loop's key, held notes with vibrato, over a loop of `seconds`. */
  function melody(seconds: number, level: number) {
    const p = new Float64Array(seconds * RATE);
    const notes = [220, 246.9, 261.6, 293.7, 329.6, 293.7, 261.6, 246.9];
    for (let k = 0; k < seconds * 4; k++)
      note(p, k * 0.25, 0.3, notes[k % 8]! * (k >= 8 ? 1.01 : 1), level, 0.006);
    return p;
  }

  it("removes the bleed while the musician plays over it (a 4 s loop), without cutting the playing", () => {
    const p = melody(4, 0.15);
    const { result, removedDb, echoToPlayingDb } = measure(p);
    console.log(
      `bleed removed, musician playing ${(-echoToPlayingDb).toFixed(1)} dB over it: ${removedDb.toFixed(1)} dB`,
    );
    expect(echoToPlayingDb).toBeLessThan(-3);
    expect(result).not.toBeNull();
    expect(removedDb).toBeGreaterThan(6);
  });

  it("never makes a take worse where the playing drowns the bleed (14 dB under it)", () => {
    const { result, removedDb, echoToPlayingDb } = measure(melody(8, 0.45));
    console.log(
      `bleed 14 dB under the playing: ${result ? `cancelled, ${removedDb.toFixed(1)} dB (fit ${result.fit.toFixed(2)}, ${Math.round(result.tail * 1000)} ms)` : "left as recorded"}`,
    );
    expect(echoToPlayingDb).toBeLessThan(-12);
    expect(removedDb).toBeGreaterThanOrEqual(-0.5);
  });

  it("leaves a loop too short to tell playing from bleed (2 s) as it was while the musician plays", () => {
    const { removedDb } = measure(melody(2, 0.15));
    expect(removedDb).toBeGreaterThanOrEqual(-0.5);
  });

  it("never makes a take worse: a musician doubling the loop's own part, a little off its time", () => {
    // The same notes as the loop, each 15–40 ms late and a few cents off: a correlation that a filter
    // adapting as it goes would chase.
    const p = new Float64Array(2 * RATE);
    const r = random(5);
    const roots = [110, 146.8, 164.8, 130.8];
    for (let b = 0; b < 4; b++) {
      const late = 0.015 + (r() + 0.5) * 0.025;
      note(p, b * 0.5 + late, 0.45, roots[b % 4]! * 1.004, 0.6);
    }
    const { removedDb, result } = measure(p);
    console.log(
      `doubling the loop's part: ${result ? `cancelled, ${removedDb.toFixed(1)} dB` : "left as recorded"}`,
    );
    // Cancelled or left as it was, never worse than the bleed it started with.
    expect(removedDb).toBeGreaterThanOrEqual(-0.5);
  });

  it("leaves a take with no bleed (headphones) as it was", () => {
    const x = loop();
    const p = new Float64Array(x.length);
    note(p, 0.2, 1, 220, 0.5);
    const take = Float32Array.from(p);
    expect(cancelBleed(take, Float32Array.from(x), RATE)).toBeNull();
  });

  it("leaves takes it can't fit as they were: silence, a silent loop, a length that doesn't match", () => {
    const x = Float32Array.from(loop());
    expect(cancelBleed(new Float32Array(x.length), x, RATE)).toBeNull();
    expect(
      cancelBleed(Float32Array.from(x), new Float32Array(x.length), RATE),
    ).toBeNull();
    expect(cancelBleed(x.slice(0, 100), x, RATE)).toBeNull();
  });
});

describe("gateSilence: silence on either side of a take", () => {
  /** Room noise all through, playing from 0.6 s to 1.4 s. */
  function take() {
    const r = random(9);
    const p = new Float64Array(2 * RATE);
    note(p, 0.6, 0.8, 196, 0.5);
    return Float32Array.from(p, (v) => v + r() * 0.004);
  }

  it("silences the noise before the first note and after the last, keeping the attack and the length", () => {
    const data = take();
    const length = data.length;
    const span = gateSilence(data, RATE)!;
    expect(data.length).toBe(length);
    // From just before the note (20 ms of pre-roll) …
    expect(span.start / RATE).toBeGreaterThan(0.55);
    expect(span.start / RATE).toBeLessThan(0.6);
    // … to its ring, under a tenth of a second after the decay into the noise.
    expect(span.end / RATE).toBeGreaterThan(1.3);
    expect(span.end / RATE).toBeLessThan(1.6);
    expect(Math.max(...data.subarray(0, span.start).map(Math.abs))).toBe(0);
    expect(Math.max(...data.subarray(span.end).map(Math.abs))).toBe(0);
    // The attack is whole: the note's first samples survive the fade.
    const at = Math.round(0.6 * RATE);
    expect(
      Math.max(...data.subarray(at, at + 200).map(Math.abs)),
    ).toBeGreaterThan(0.05);
  });

  it("leaves a take that's all playing, or all noise, as it was", () => {
    const r = random(4);
    const noise = Float32Array.from({ length: RATE }, () => r() * 0.01);
    expect(playingSpan(noise, RATE)).toBeNull();
    expect(gateSilence(noise.slice(), RATE)).toBeNull();
    const all = new Float64Array(RATE);
    for (let k = 0; k < 4; k++) note(all, k * 0.25, 0.3, 220, 0.5);
    expect(gateSilence(Float32Array.from(all), RATE)).toBeNull();
  });

  /**
   * Strums that never stop (Bryan, 11 December: "pauses awkwardly at the end before it restarts"):
   * 2 bars at 48 kHz, a 196 Hz tone at 0.4 restarting on every beat with a 2 ms attack and dying away
   * `decayDb` by the next beat, over room noise at 0.002.
   */
  function strums(bpm: number, decayDb: number) {
    const rate = 48_000;
    const beat = Math.round((60 / bpm) * rate);
    const r = random(21);
    const data = new Float32Array(8 * beat);
    const attack = Math.round(0.002 * rate);
    for (let i = 0; i < data.length; i++) {
      const into = i % beat;
      const envelope =
        Math.min(1, into / attack) * 10 ** ((-decayDb * (into / beat)) / 20);
      data[i] =
        0.4 * envelope * Math.sin((2 * Math.PI * 196 * into) / rate) +
        r() * 0.004;
    }
    return { data, rate };
  }
  /** Seconds of a take that the trim changed. */
  function changed(before: Float32Array, after: Float32Array, rate: number) {
    let count = 0;
    for (let i = 0; i < before.length; i++)
      if (before[i] !== after[i]) count += 1;
    return count / rate;
  }

  it("never mutes the ring of strums that don't stop (the pause before the loop restarts)", () => {
    for (const bpm of [60, 90, 120])
      for (const decayDb of [6, 12, 20, 30]) {
        const { data, rate } = strums(bpm, decayDb);
        const kept = data.slice();
        gateSilence(kept, rate);
        expect(
          changed(data, kept, rate),
          `${decayDb} dB a beat at ${bpm} BPM`,
        ).toBe(0);
      }
  });

  it("mutes only what is far under the playing when notes die right away (40 dB a beat)", () => {
    for (const bpm of [60, 90, 120]) {
      const { data, rate } = strums(bpm, 40);
      const kept = data.slice();
      gateSilence(kept, rate);
      const { size, rms, peak } = levels(data, rate);
      for (let w = 0; w < rms.length; w++) {
        const window = kept.subarray(w * size, (w + 1) * size);
        if (window.some((v) => v !== 0)) continue;
        expect(rms[w]!, `window ${w} at ${bpm} BPM`).toBeLessThan(peak * 0.03);
      }
    }
  });
});
