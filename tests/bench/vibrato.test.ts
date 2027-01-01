/**
 * Wide vibrato through the tuner's real listening path (tuner/listen.ts), on made-up voices: no
 * recordings, and no sound is played. A long window has no one period when the pitch swings by a
 * whole tone inside it, and the tuner went blank (docs/proposals/tools/better-listening.md, LI1).
 */
import { describe, expect, it } from "vitest";
import { detectPitch } from "../../packages/sdk/src/input/pitch";
import { HOP, listen, WINDOW } from "./tuner/listen";
import { noise, sung, vibratoOf } from "./tuner/sung";

const cents = (a: number, b: number) => 1200 * Math.log2(a / b);
const midiOf = (hz: number) => Math.round(69 + 12 * Math.log2(hz / 440));

/** Each window's reading of a sound, as the app takes them: cents from `hz`, or null. */
function readings(samples: Float32Array, rate: number, hz: number) {
  const out: (number | null)[] = [];
  for (let end = WINDOW; end <= samples.length; end += HOP) {
    const pitch = detectPitch(samples.subarray(end - WINDOW, end), rate);
    out.push(pitch && pitch.clarity >= 0.85 ? cents(pitch.hz, hz) : null);
  }
  return out;
}

describe("wide vibrato", () => {
  // Low and high voices, slow to fast, to two semitones either way, at both usual microphone rates.
  const cases = [
    { hz: 110, width: 112, rate: 6.5, sampleRate: 48_000 },
    { hz: 196, width: 130, rate: 5, sampleRate: 44_100 },
    { hz: 261.63, width: 100, rate: 4, sampleRate: 48_000 },
    { hz: 440, width: 200, rate: 6, sampleRate: 48_000 },
    { hz: 440, width: 160, rate: 8, sampleRate: 44_100 },
    { hz: 880, width: 160, rate: 6, sampleRate: 48_000 },
    { hz: 1046.5, width: 200, rate: 5.5, sampleRate: 44_100 },
  ];
  for (const { hz, width, rate, sampleRate } of cases)
    it(`names ${hz} Hz swinging ±${width} cents at ${rate} Hz (${sampleRate / 1000} kHz)`, () => {
      const heard = listen(
        sung(hz, sampleRate, 1.2, vibratoOf(width, rate)),
        sampleRate,
        { seconds: 1.2, level: 0.1 },
      );
      // From the first window that is all voice.
      const from = WINDOW / 2 / sampleRate;
      const settled = heard.readings.filter((r) => r.time >= from);
      const windows = Math.floor((1.2 * sampleRate - WINDOW) / HOP) + 1;
      expect(settled.length / windows).toBeGreaterThan(rate < 5 ? 0.7 : 0.95);
      // A slow swing can go one way through a whole window, like a slide; the next one turns.
      let gap = 0;
      settled.forEach((r, i) => {
        if (i) gap = Math.max(gap, r.time - settled[i - 1]!.time);
      });
      expect(gap).toBeLessThan(0.12);
      for (const reading of settled)
        expect(Math.abs(cents(reading.hz, hz))).toBeLessThanOrEqual(width + 5);
      // The display: this note, and no other, once the voice is settled.
      const shown = heard.shown.filter((s) => s.time >= from + 0.1);
      expect(shown.length).toBeGreaterThan(0);
      const right = shown.filter((s) => s.midi === midiOf(hz)).length;
      expect(right / shown.length).toBeGreaterThan(0.95);
    });

  it("gives no pitch between two notes for a slide or a step", () => {
    for (const glide of [0.04, 0.1])
      for (const step of [300, 400, 700, -400]) {
        const slide = (t: number) =>
          step * Math.min(1, Math.max(0, (t - 0.3) / glide));
        const between = readings(
          sung(220, 48_000, 0.7, slide),
          48_000,
          220,
        ).filter(
          (c) => c !== null && Math.abs(c) > 60 && Math.abs(c - step) > 60,
        );
        // One window may catch the edge of a slow slide, as before; a note needs three.
        expect(
          between.length,
          `${step} cents in ${glide} s`,
        ).toBeLessThanOrEqual(2);
      }
  });

  it("doesn't guess at a still note under loud noise", () => {
    // Too noisy for the long window. Short pieces can agree on a wrong pitch (a faint fundamental's
    // octave, or a chance long period): silence is right, as before.
    const voices = [
      { hz: 440, partials: [0.1, 1, 0.7, 0.5, 0.35, 0.25, 0.18] },
      { hz: 659.26, partials: [1, 0.6, 0.4, 0.3, 0.2, 0.1] },
      { hz: 880, partials: [1, 0.6, 0.4, 0.3, 0.2, 0.1] },
    ];
    for (const { hz, partials } of voices)
      for (const seed of [1, 2, 3]) {
        const hiss = noise(seed);
        const samples = new Float32Array(WINDOW + 6 * HOP).map((_, i) => {
          let v = 0.12 * hiss();
          partials.forEach((amp, k) => {
            v +=
              0.15 *
              amp *
              Math.sin((2 * Math.PI * hz * (k + 1) * i) / 48_000 + k);
          });
          return v;
        });
        const wrong = readings(samples, 48_000, hz).filter(
          (c) => c !== null && Math.abs(c) > 50,
        );
        expect(wrong, `${hz} Hz, noise ${seed}`).toEqual([]);
      }
  });

  it("still gives nothing for noise in a full window", () => {
    const hiss = noise(7);
    const samples = new Float32Array(WINDOW * 3).map(() => 0.3 * hiss());
    expect(readings(samples, 48_000, 440).every((c) => c === null)).toBe(true);
  });
});
