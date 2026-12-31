import { describe, expect, it } from "vitest";
import { drumHits } from "./drum-hits";

const RATE = 22_050;

/** A made-up drum track: a low thump (kick), a burst of low-mid noise (snare), a hiss (hat). */
function track(
  pattern: { drum: "kick" | "snare" | "hat"; time: number }[],
  seconds: number,
) {
  const out = new Float32Array(seconds * RATE);
  let seed = 7;
  const noise = () =>
    ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const { drum, time } of pattern) {
    const start = Math.round(time * RATE);
    const length = Math.round(RATE * (drum === "hat" ? 0.04 : 0.12));
    let low = 0;
    let rumble = 0;
    let previous = 0;
    for (let i = 0; i < length && start + i < out.length; i++) {
      const fade = Math.exp((-5 * i) / length);
      const white = noise();
      if (drum === "kick")
        out[start + i]! += 0.8 * fade * Math.sin((2 * Math.PI * 60 * i) / RATE);
      else if (drum === "snare") {
        // Noise between about 200 and 900 Hz (two one-pole low-passes, one taken from the other).
        low += 0.23 * (white - low);
        rumble += 0.055 * (low - rumble);
        out[start + i]! += 1.2 * fade * (low - rumble);
      } else {
        // Noise with its lows taken out.
        out[start + i]! += 0.3 * fade * (white - previous);
        previous = white;
      }
    }
  }
  return out;
}

describe("drumHits", () => {
  it("finds kick, snare and hat where they were struck", () => {
    const pattern: { drum: "kick" | "snare" | "hat"; time: number }[] = [];
    for (let beat = 0; beat < 16; beat++) {
      const time = 0.5 + beat * 0.5;
      pattern.push({ drum: beat % 2 ? "snare" : "kick", time });
      pattern.push({ drum: "hat", time: time + 0.25 });
    }
    const hits = drumHits(track(pattern, 9), RATE);
    for (const drum of ["kick", "snare", "hat"] as const) {
      const truth = pattern.filter((p) => p.drum === drum).map((p) => p.time);
      const found = hits.filter((h) => h.drum === drum).map((h) => h.time);
      const matched = truth.filter((t) =>
        found.some((f) => Math.abs(f - t) < 0.05),
      ).length;
      expect(matched, `${drum} found`).toBeGreaterThanOrEqual(truth.length - 1);
      // A snare's hiss reaches the hat's band, so a hat heard with a snare isn't counted against it.
      const snares = pattern
        .filter((p) => p.drum === "snare")
        .map((p) => p.time);
      const extra = found.filter(
        (f) =>
          !truth.some((t) => Math.abs(f - t) < 0.05) &&
          !(drum === "hat" && snares.some((t) => Math.abs(f - t) < 0.05)),
      );
      expect(extra.length, `${drum} extra`).toBeLessThanOrEqual(1);
    }
  });

  it("hears a ringing cymbal once, at its stroke, not at every wobble of its ring", () => {
    // Eight strokes a second apart, each ringing for 0.8 s and wobbling in loudness eleven times a second.
    const out = new Float32Array(9 * RATE);
    let seed = 11;
    const noise = () =>
      ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const strokes = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5];
    for (const time of strokes) {
      let previous = 0;
      const start = Math.round(time * RATE);
      for (let i = 0; i < 0.8 * RATE; i++) {
        const t = i / RATE;
        const white = noise();
        const ring =
          Math.exp(-t * 3) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 11 * t));
        out[start + i]! += 0.3 * ring * (white - previous);
        previous = white;
      }
    }
    const hats = drumHits(out, RATE)
      .filter((h) => h.drum === "hat")
      .map((h) => h.time);
    const matched = strokes.filter((t) =>
      hats.some((f) => Math.abs(f - t) < 0.05),
    ).length;
    expect(matched).toBeGreaterThanOrEqual(strokes.length - 1);
    expect(hats.length).toBeLessThanOrEqual(strokes.length + 1);
  });

  it("finds nothing in silence", () => {
    expect(drumHits(new Float32Array(RATE * 3), RATE)).toEqual([]);
  });
});
