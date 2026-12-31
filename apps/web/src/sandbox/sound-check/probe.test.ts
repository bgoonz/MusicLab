import { describe, expect, it } from "vitest";
import { chirp, findProbes, probeTimes } from "./probe";

/** The same "random" noise every run. */
function noise(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * 2 - 1;
  };
}

const START = 10;
const times = probeTimes(START + 0.2);

/** Four seconds of microphone: room noise, then the chirps `delay` seconds late at `level`. */
function room(
  options: {
    rate?: number;
    delay?: number;
    level?: number;
    noiseLevel?: number;
    echo?: number;
    seed?: number;
    add?: (t: number) => number;
  } = {},
) {
  const {
    rate = 48_000,
    delay = 0.05,
    level = 0.1,
    noiseLevel = 0.01,
    echo = 0,
    seed = 1,
    add,
  } = options;
  const random = noise(seed);
  const samples = new Float32Array(rate * 4);
  for (let i = 0; i < samples.length; i++)
    samples[i] = noiseLevel * random() + (add ? add(i / rate) : 0);
  const probe = chirp(rate).sin;
  for (const time of times)
    for (const [late, gain] of [
      [0, level],
      [0.005, level * echo],
    ] as const) {
      const at = Math.round((time - START + delay + late) * rate);
      for (let i = 0; i < probe.length && at + i < samples.length; i++)
        samples[at + i]! += gain * probe[i]!;
    }
  return findProbes(samples, START, times, rate);
}

describe("findProbes", () => {
  it.each([0, 0.012, 0.05, 0.23, 0.6])(
    "finds a delay of %s s to within half a millisecond",
    (delay) => {
      const result = room({ delay });
      expect(result.heard).toBe(5);
      expect(Math.abs(result.delay! - delay)).toBeLessThan(0.0005);
    },
  );
  it.each([44_100, 48_000, 16_000])("works at %s Hz", (rate) => {
    expect(Math.abs(room({ rate, delay: 0.08 }).delay! - 0.08)).toBeLessThan(
      0.0005,
    );
  });
  it("hears what leaks out of headphones, ten times quieter than the room's noise", () => {
    const result = room({ level: 0.002, noiseLevel: 0.02, delay: 0.21 });
    expect(Math.abs(result.delay! - 0.21)).toBeLessThan(0.001);
  });
  it("takes the sound itself, not its louder echo", () => {
    expect(
      Math.abs(room({ delay: 0.04, echo: 1.4 }).delay! - 0.04),
    ).toBeLessThan(0.0005);
  });
  it("never makes a number up from noise", () => {
    for (let seed = 1; seed <= 40; seed++)
      expect(
        room({ rate: 16_000, level: 0, noiseLevel: 0.2, seed }).delay,
      ).toBeNull();
  });
  it("isn't fooled by a metronome or a held note", () => {
    const tone = (t: number) =>
      0.3 * Math.sin(2 * Math.PI * 440 * t) * (t % 0.5 < 0.3 ? 1 : 0);
    expect(room({ level: 0, add: tone }).delay).toBeNull();
    const click = (t: number) =>
      t % 0.5 < 0.004 ? 0.8 * Math.sin(2 * Math.PI * 2_000 * t) : 0;
    expect(room({ level: 0, add: click }).delay).toBeNull();
    // And still finds the chirps under them.
    expect(
      Math.abs(room({ level: 0.05, add: click, delay: 0.1 }).delay! - 0.1),
    ).toBeLessThan(0.001);
  });
  it("needs a working microphone", () => {
    expect(room({ level: 0, noiseLevel: 0 }).delay).toBeNull();
  });
});
