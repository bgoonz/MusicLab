/**
 * Clap detection through the onset detector the microphone worklet runs (on the web and in the phone
 * app), on synthetic audio: claps at three tempos with timing jitter, missed and extra claps, room
 * noise, and the tool's marimba leaking from the speaker. Bryan, 10 December: the Polyrhythm
 * Trainer's clap input "needs much more thorough testing".
 *
 * On 10 December the detector before this change found 14–18% of claps under a loud speaker at
 * 160 BPM and fired 10–19 times on room noise alone per condition; the floors below are what this
 * one does, a little under, so a change that makes it worse fails here.
 */
import { describe, expect, it } from "vitest";
import { OnsetDetector } from "./analysis";
import { clapAudio, compareOnsets, detectAll, planClaps } from "./clap-audio";

const RATE = 48000;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

/** The player claps the low voice of 3 against 2; the speaker plays the high voice. */
function condition(bpm: number, noise: number, speaker: number) {
  let found = 0;
  let total = 0;
  let stray = 0;
  let worst = 0;
  for (const seed of SEEDS) {
    const beat = 60 / bpm;
    const targets = Array.from({ length: 16 }, (_, i) => 0.5 + i * beat);
    const plan = planClaps(targets, {
      jitter: 0.015,
      missed: 0.1,
      extras: 2,
      seed: seed * bpm,
    });
    const other = Array.from(
      { length: 24 },
      (_, i) => 0.5 + (i * beat * 2) / 3,
    ).filter((time) => !targets.some((t) => Math.abs(t - time) < 0.001));
    const audio = clapAudio({
      sampleRate: RATE,
      seconds: targets.at(-1)! + 1,
      claps: plan.claps,
      noise,
      bleed: speaker
        ? other.map((time) => ({ time, hz: 784, level: speaker }))
        : [],
      seed: seed * bpm + 1,
    });
    const times = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      audio,
      RATE,
    ).map((o) => o.time);
    const claps = compareOnsets(
      plan.claps.map((c) => c.time),
      times,
    );
    found += claps.hits;
    total += plan.claps.length;
    worst = Math.max(worst, ...claps.errors.map(Math.abs));
    // Onsets that are neither a clap nor a speaker note: nothing downstream can explain those away.
    stray += compareOnsets(
      [...plan.claps.map((c) => c.time), ...(speaker ? other : [])],
      times,
    ).falsePositives;
  }
  return { rate: (100 * found) / total, stray, worst };
}

// [BPM, room noise RMS, speaker level at the microphone, lowest % of claps found]
const FLOORS: [number, number, number, number][] = [
  [60, 0, 0, 100],
  [60, 0, 0.15, 100],
  [60, 0, 0.4, 100],
  [60, 0.02, 0, 100],
  [60, 0.02, 0.15, 100],
  [60, 0.02, 0.4, 99],
  [60, 0.05, 0, 97],
  [60, 0.05, 0.15, 93],
  [60, 0.05, 0.4, 88],
  [100, 0, 0, 100],
  [100, 0, 0.15, 100],
  [100, 0, 0.4, 99],
  [100, 0.02, 0, 100],
  [100, 0.02, 0.15, 100],
  [100, 0.02, 0.4, 95],
  [100, 0.05, 0, 96],
  [100, 0.05, 0.15, 93],
  [100, 0.05, 0.4, 87],
  [160, 0, 0, 100],
  [160, 0, 0.15, 97],
  [160, 0, 0.4, 80],
  [160, 0.02, 0, 100],
  [160, 0.02, 0.15, 97],
  [160, 0.02, 0.4, 84],
  [160, 0.05, 0, 96],
  [160, 0.05, 0.15, 91],
  [160, 0.05, 0.4, 66],
];

describe("clap onsets", () => {
  it.each([44100, 48000, 96000])(
    "keeps alternating loud and soft hits 80 ms apart at %i Hz",
    (sampleRate) => {
      const claps = Array.from({ length: 6 }, (_, i) => ({
        time: 0.3 + i * 0.08,
        level: i % 2 ? 0.2 : 0.4,
      }));
      const audio = clapAudio({
        sampleRate,
        seconds: 1.5,
        claps,
        noise: 0.002,
      });
      const hits = detectAll(
        new OnsetDetector({ sampleRate }),
        audio,
        sampleRate,
      );
      expect(hits).toHaveLength(claps.length);
      hits.forEach((hit, i) =>
        expect(Math.abs(hit.time - claps[i]!.time)).toBeLessThan(0.005),
      );
    },
  );

  for (const [bpm, noise, speaker, floor] of FLOORS)
    it(`${bpm} BPM, room noise ${noise}, speaker ${speaker}: finds ${floor}% or more of the claps, on time, and nothing else`, () => {
      const { rate, stray, worst } = condition(bpm, noise, speaker);
      expect(rate).toBeGreaterThanOrEqual(floor);
      expect(stray).toBe(0);
      // Within 4 ms in a quiet room; a clap over a ringing note can be found a few ms into it.
      expect(worst).toBeLessThan(noise === 0 && speaker === 0 ? 0.004 : 0.012);
    });

  it("doesn't fire on the room noise while it settles", () => {
    const audio = clapAudio({
      sampleRate: RATE,
      seconds: 2,
      claps: [],
      noise: 0.05,
    });
    expect(
      detectAll(new OnsetDetector({ sampleRate: RATE }), audio, RATE),
    ).toEqual([]);
  });

  it("finds a quiet clap over a loud ringing note that hid it from the whole-signal average", () => {
    const audio = clapAudio({
      sampleRate: RATE,
      seconds: 1.5,
      claps: [{ time: 0.62, level: 0.2 }],
      bleed: [{ time: 0.5, hz: 262, level: 0.5 }],
    });
    const found = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      audio,
      RATE,
    );
    expect(found.map((o) => Math.round(o.time * 100))).toEqual([50, 62]);
  });

  it("finds each of a run of repeated notes once (for the tools that listen to an instrument)", () => {
    // Ringing into each other, a low and a high note in turn (the detector before this change found
    // 5 of 8 of these at 440 Hz).
    const notes = Array.from({ length: 8 }, (_, i) => ({
      time: 0.3 + i * 0.25,
      hz: i % 2 ? 440 : 196,
      level: 0.3,
    }));
    const audio = clapAudio({
      sampleRate: RATE,
      seconds: 2.5,
      claps: [],
      bleed: notes,
    });
    const found = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      audio,
      RATE,
    );
    expect(
      compareOnsets(
        notes.map((n) => n.time),
        found.map((o) => o.time),
        0.01,
      ),
    ).toMatchObject({ hits: 8, falsePositives: 0 });
  });

  it("says how bright each attack is: a clap brighter than a marimba note", () => {
    const audio = clapAudio({
      sampleRate: RATE,
      seconds: 1.5,
      claps: [{ time: 1, level: 0.5 }],
      bleed: [{ time: 0.4, hz: 262, level: 0.4 }],
    });
    const [note, clap] = detectAll(
      new OnsetDetector({ sampleRate: RATE }),
      audio,
      RATE,
    );
    expect(note!.bright!).toBeLessThan(0.1);
    expect(clap!.bright!).toBeGreaterThan(note!.bright! * 3);
  });
});
