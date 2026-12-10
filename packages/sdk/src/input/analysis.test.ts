import { describe, expect, it } from "vitest";
import {
  OnsetDetector,
  centsFrom,
  describePitch,
  detectPitch,
  parseMidiMessage,
  scoreTiming,
} from "./analysis";

const RATE = 48_000;

/** A test tone: fundamental plus optional harmonics, like a real instrument. */
function tone(hz: number, seconds = 0.05, harmonics: number[] = [1]) {
  const samples = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < samples.length; i++) {
    let v = 0;
    harmonics.forEach((amp, h) => {
      v += amp * Math.sin((2 * Math.PI * hz * (h + 1) * i) / RATE);
    });
    samples[i] = 0.3 * v;
  }
  return samples;
}

describe("pitch", () => {
  it("names notes and cents", () => {
    expect(describePitch(440)).toMatchObject({
      note: "A4",
      midi: 69,
      cents: 0,
    });
    expect(describePitch(261.63)).toMatchObject({
      note: "C4",
      midi: 60,
      cents: 0,
    });
    expect(describePitch(446)).toMatchObject({ note: "A4", cents: 23 });
    expect(describePitch(427)).toMatchObject({ note: "G#4", cents: 48 });
    expect(centsFrom(440 * 2 ** (10 / 1200), 69)).toBe(10);
  });

  for (const hz of [82.41, 110, 196, 261.63, 440, 880, 1318.5]) {
    it(`detects ${hz} Hz within 3 cents`, () => {
      const result = detectPitch(tone(hz, 0.06), RATE);
      expect(result).not.toBeNull();
      expect(
        Math.abs(centsFrom(result!.hz, describePitch(hz).midi)),
      ).toBeLessThanOrEqual(3);
      expect(result!.clarity).toBeGreaterThanOrEqual(0.85);
    });
  }

  it("finds the fundamental of a rich tone with a weak fundamental (no octave error)", () => {
    // Like a low brass or voice note: harmonics stronger than the fundamental.
    const result = detectPitch(tone(110, 0.06, [0.3, 1, 0.8, 0.6, 0.4]), RATE);
    expect(describePitch(result!.hz).note).toBe("A2");
  });

  it("reads a steady tone to a fraction of a cent, including bass and high notes", () => {
    // The microphone hands the tuner a window this long. Harmonics included, as on a real string.
    const seconds = 8192 / RATE;
    for (const hz of [
      32.7, 41.2, 82.41, 110, 196, 261.63, 440, 880, 1760, 2637,
    ]) {
      const result = detectPitch(
        tone(hz, seconds, [1, 0.55, 0.3, 0.18, 0.1]),
        RATE,
      );
      expect(result, String(hz)).not.toBeNull();
      const cents = Math.abs(1200 * Math.log2(result!.hz / hz));
      // Lowest bass notes share a window with their second harmonic, so the peak
      // moves by a few tenths. From the guitar's A string up, a tenth of a cent.
      expect(cents, `${hz} Hz was ${cents.toFixed(3)} cents off`).toBeLessThan(
        hz < 80 ? 0.35 : 0.1,
      );
    }
    const sharp = 440 * 2 ** (0.4 / 1200);
    const result = detectPitch(tone(sharp, seconds, [1, 0.4, 0.2]), RATE)!;
    const read = 1200 * Math.log2(result.hz / 440);
    expect(Math.abs(read - 0.4)).toBeLessThan(0.15);
  });

  it("tunes the fundamental of an inharmonic string, not the stretched harmonics", () => {
    const f0 = 82.41;
    const B = 0.0004;
    const seconds = 8192 / RATE;
    const samples = new Float32Array(Math.round(seconds * RATE));
    for (let i = 0; i < samples.length; i++) {
      let v = 0;
      for (let k = 1; k <= 8; k++)
        v +=
          (1 / k) *
          Math.sin(
            (2 * Math.PI * k * f0 * Math.sqrt(1 + B * k * k) * i) / RATE,
          );
      samples[i] = 0.15 * v;
    }
    const result = detectPitch(samples, RATE);
    expect(result).not.toBeNull();
    expect(Math.abs(1200 * Math.log2(result!.hz / f0))).toBeLessThan(1);
  });

  it("keeps hearing a note through the short gaps of a plucked tone", () => {
    // The fake microphone, and a lot of real playing, is sound then a short rest.
    // The tuner's hold logic allows a gap of about 0.3 s; detection has to come back sooner.
    const on = Math.round(0.3 * RATE);
    const off = Math.round(0.2 * RATE);
    const cycle = on + off;
    const total = cycle * 3;
    const signal = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      if (i % cycle < on)
        signal[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / RATE);
    }
    const window = 8192;
    const times: number[] = [];
    for (let end = window; end <= total; end += 1024) {
      const result = detectPitch(signal.subarray(end - window, end), RATE);
      if (
        result &&
        result.clarity >= 0.85 &&
        Math.abs(1200 * Math.log2(result.hz / 440)) < 5
      )
        times.push(end / RATE);
    }
    expect(times.length).toBeGreaterThan(10);
    let gap = 0;
    for (let i = 1; i < times.length; i++)
      gap = Math.max(gap, times[i]! - times[i - 1]!);
    expect(gap).toBeLessThan(0.28);
  });

  it("returns nothing for silence or noise", () => {
    expect(detectPitch(new Float32Array(2048), RATE)).toBeNull();
    const noise = new Float32Array(2048).map(() => Math.random() * 0.6 - 0.3);
    expect(detectPitch(noise, RATE)).toBeNull();
  });
});

describe("onsets", () => {
  it("finds each attack in a click track, once, at the right time", () => {
    const detector = new OnsetDetector({ sampleRate: RATE });
    const seconds = 2;
    const signal = new Float32Array(seconds * RATE);
    const attacks = [0.25, 0.75, 1.25, 1.6];
    for (const at of attacks) {
      const start = Math.round(at * RATE);
      for (let i = 0; i < 0.08 * RATE; i++)
        signal[start + i] =
          0.5 *
          Math.exp(-i / (0.015 * RATE)) *
          Math.sin((2 * Math.PI * 800 * i) / RATE);
    }
    const found: number[] = [];
    for (let i = 0; i < signal.length; i += 128)
      found.push(
        ...detector
          .process(signal.subarray(i, i + 128), i / RATE)
          .map((o) => o.time),
      );
    expect(found).toHaveLength(attacks.length);
    found.forEach((time, i) =>
      expect(Math.abs(time - attacks[i]!)).toBeLessThan(0.005),
    );
  });

  it("ignores a steady sustained note after its attack", () => {
    const detector = new OnsetDetector({ sampleRate: RATE });
    // After a moment of silence: the detector listens to the room for its first 100 ms.
    const note = new Float32Array(Math.round(1.7 * RATE));
    note.set(tone(220, 1.5), Math.round(0.2 * RATE));
    let count = 0;
    for (let i = 0; i < note.length; i += 128)
      count += detector.process(note.subarray(i, i + 128), i / RATE).length;
    expect(count).toBe(1);
  });
});

describe("MIDI", () => {
  it("parses note on/off on any channel, and velocity 0 as off", () => {
    expect(parseMidiMessage([0x90, 60, 127])).toMatchObject({
      type: "note-on",
      midi: 60,
      note: "C4",
      velocity: 1,
      channel: 1,
    });
    expect(parseMidiMessage([0x93, 69, 64])).toMatchObject({
      type: "note-on",
      note: "A4",
      channel: 4,
    });
    expect(parseMidiMessage([0x90, 60, 0])).toMatchObject({ type: "note-off" });
    expect(parseMidiMessage([0x80, 61, 40])).toMatchObject({
      type: "note-off",
      note: "C#4",
    });
    expect(parseMidiMessage([0xb0, 64, 127])).toBeNull(); // sustain pedal
    expect(parseMidiMessage([0xf8])).toBeNull(); // clock
  });
});

describe("timing score", () => {
  it("matches each played note to the nearest expected one", () => {
    const result = scoreTiming([1, 2, 3, 4], [1.02, 1.98, 3.5, 4.01, 2.03]);
    expect(result.hits.map((h) => Math.round(h.error * 1000))).toEqual([
      20, -20, 10,
    ]);
    expect(result.missed).toEqual([3]);
    expect(result.extra).toEqual([3.5, 2.03]);
    expect(result.meanAbsError).toBeCloseTo((0.02 + 0.02 + 0.01) / 3);
    expect(result.meanError).toBeCloseTo(0.01 / 3);
  });

  it("reports nothing played as all missed", () => {
    expect(scoreTiming([1, 2], [])).toMatchObject({
      hits: [],
      missed: [1, 2],
      meanAbsError: null,
    });
  });
});
