import { describe, expect, it } from "vitest";
import { gateSilence, levels, playingSpan } from "./looper-dsp";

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
