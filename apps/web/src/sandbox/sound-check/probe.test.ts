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
  // GitHub's browsers play a beep in place of a microphone, and once the check measured a delay from it (31 December).
  const BEATS: Record<string, (t: number) => number> = {
    beep: (t) => (t < 0.02 ? 0.5 * Math.sin(2 * Math.PI * 440 * t) : 0),
    click: (t) => (t < 0.004 ? 0.8 * Math.sin(2 * Math.PI * 2_000 * t) : 0),
    tick: (t) => (t < 0.001 ? 0.8 : 0),
    "wood block": (t) =>
      t < 0.06
        ? 0.5 * Math.exp(-t / 0.01) * Math.sin(2 * Math.PI * 1_000 * t)
        : 0,
  };
  it.each(Object.keys(BEATS))(
    "never takes a steady %s for its chirps, wherever the beat falls",
    (name) => {
      const wrong: string[] = [];
      for (const bpm of [60, 90, 120, 132, 240])
        for (let from = 0; from < 6; from++) {
          const every = 60 / bpm;
          const add = (t: number) =>
            BEATS[name]!((t + (from / 6) * every) % every);
          const noiseLevel = from % 2 ? 0 : 0.0005;
          if (room({ rate: 16_000, level: 0, noiseLevel, add }).delay !== null)
            wrong.push(`${bpm} a minute, start ${from}`);
        }
      expect(wrong).toEqual([]);
    },
  );
  it("still hears a small speaker that overloads, in a room that echoes, over a beat", () => {
    const random = noise(9);
    for (let from = 0; from < 6; from++) {
      const delay = 0.03 + from * 0.041;
      const samples = new Float32Array(16_000 * 4);
      const probe = chirp(16_000).sin;
      const echoes = Array.from({ length: 60 }, () => {
        const late = 0.003 + 0.2 * Math.abs(random());
        return [late, 0.3 * random() * Math.exp(-late / 0.05)] as const;
      });
      for (const time of times)
        for (const [late, gain] of [[0, 1] as const, ...echoes]) {
          const at = Math.round((time - START + delay + late) * 16_000);
          for (let i = 0; i < probe.length && at + i < samples.length; i++)
            samples[at + i]! += 0.3 * gain * probe[i]!;
        }
      for (let i = 0; i < samples.length; i++)
        samples[i] =
          Math.max(-0.12, Math.min(0.12, samples[i]!)) +
          0.003 * random() +
          0.2 * BEATS["wood block"]!((i / 16_000 + from * 0.07) % 0.5);
      const result = findProbes(samples, START, times, 16_000);
      expect(Math.abs(result.delay! - delay)).toBeLessThan(0.001);
    }
  });
  it("still hears its chirps when the phone drops a few milliseconds halfway", () => {
    const rate = 16_000;
    const probe = chirp(rate).sin;
    const random = noise(5);
    // The last two chirps come `dropped` samples earlier than the first three (128 to 480 at 48 kHz).
    for (const dropped of [43, 85, 110, 160]) {
      const samples = new Float32Array(rate * 4);
      for (let i = 0; i < samples.length; i++) samples[i] = 0.004 * random();
      times.forEach((time, n) => {
        const at =
          Math.round((time - START + 0.09) * rate) - (n > 2 ? dropped : 0);
        for (let i = 0; i < probe.length; i++)
          samples[at + i]! += 0.1 * probe[i]!;
      });
      const result = findProbes(samples, START, times, rate);
      expect(Math.abs(result.delay! - 0.09)).toBeLessThan(0.0005);
    }
  });
  it("needs a working microphone", () => {
    expect(room({ level: 0, noiseLevel: 0 }).delay).toBeNull();
  });
});
