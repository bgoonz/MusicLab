import { describe, expect, it } from "vitest";
import {
  OnsetDetector,
  centsFrom,
  describePitch,
  detectPitch,
  parseMidiMessage,
  createMidiNoteStream,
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

  it("reads a bassoon-like low note at its period, not its loud second harmonic", () => {
    // A#3 with the fundamental 25 dB under the second harmonic and the third 20 dB under (as the
    // band's bassoon sample, measured by the listening bench): YIN's first dip is half the period.
    const hz = 233.08;
    const result = detectPitch(
      tone(hz, 8192 / RATE, [0.056, 1, 0.1, 0.18, 0.025, 0.02]),
      RATE,
    );
    expect(describePitch(result!.hz).note).toBe("A#3");
    expect(Math.abs(centsFrom(result!.hz, 58))).toBeLessThan(1);
  });

  it("reads a low string through a small microphone two octaves down, at its period", () => {
    // F#1 with the first three partials gone (a phone's microphone takes away a bass's bottom).
    const result = detectPitch(
      tone(46.25, 8192 / RATE, [0, 0, 0, 1, 0.5, 0.7, 0.3, 0.4]),
      RATE,
    );
    expect(describePitch(result!.hz).note).toBe("F#1");
  });

  it("doesn't call a steady tone an octave lower", () => {
    for (const hz of [41.2, 98, 440, 1760, 3520]) {
      const result = detectPitch(
        tone(hz, 8192 / RATE, [1, 0.5, 0.3, 0.2]),
        RATE,
      );
      expect(describePitch(result!.hz).midi, `${hz} Hz`).toBe(
        describePitch(hz).midi,
      );
    }
  });

  it("reads a top C8 (above the old 4200 Hz ceiling)", () => {
    const result = detectPitch(tone(4186, 8192 / RATE), RATE);
    expect(describePitch(result!.hz).note).toBe("C8");
  });

  it("isn't thrown by a metronome click over a fading note", () => {
    // The SDK's beep (1760 Hz, 1 ms attack, 8 ms decay) 20 dB over a G5 that has faded: the window
    // without the click is read, at any place the click falls in the window.
    const hz = 783.99;
    for (const at of [500, 2500, 4000, 6000, 7600]) {
      const samples = tone(hz, 8192 / RATE, [1, 0.4, 0.2]);
      for (let i = 0; i < samples.length; i++) samples[i] = samples[i]! * 0.1;
      for (let i = at; i < Math.min(samples.length, at + 0.08 * RATE); i++) {
        const t = (i - at) / RATE;
        const envelope = t < 0.001 ? t / 0.001 : Math.exp(-(t - 0.001) / 0.008);
        samples[i] =
          samples[i]! + 0.6 * envelope * Math.sin(2 * Math.PI * 1760 * t);
      }
      const result = detectPitch(samples, RATE);
      if (result)
        expect(describePitch(result.hz).note, `click at ${at}`).toBe("G5");
    }
  });

  it("reads a new note's attack within 64 ms, and a note that goes on", () => {
    // Silence, then a note: until the attack is 64 ms old it may be a click, so nothing is read.
    const samples = new Float32Array(8192);
    const note = tone(440, 1, [1, 0.5]);
    samples.set(note.subarray(0, 4096), 4096);
    expect(describePitch(detectPitch(samples, RATE)!.hz).note).toBe("A4");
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

  /** Notes of 0.15 s every half second, each in a little room noise; `spoil` changes what was recorded. */
  const notes = (spoil: (signal: Float32Array) => void, hz = 440) => {
    const signal = new Float32Array(Math.round(4.2 * RATE));
    for (let i = 0; i < signal.length; i++) {
      const t = i / RATE - 0.2;
      const since = t < 0 ? Infinity : t % 0.5;
      signal[i] = 0.0004 * Math.sin(i * 12.9898 * (1 + (i % 7)));
      if (since < 0.15)
        signal[i]! +=
          0.5 * Math.exp(-since / 0.08) * Math.sin(2 * Math.PI * hz * since);
    }
    spoil(signal);
    const detector = new OnsetDetector({ sampleRate: RATE });
    const found: number[] = [];
    for (let i = 0; i < signal.length; i += 128)
      for (const { time } of detector.process(
        signal.subarray(i, i + 128),
        i / RATE,
      ))
        found.push(Math.round((time - 0.2) * 1000));
    return found;
  };
  const EVERY = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500];

  it.each([110, 440, 1760])(
    "a hole in a note, where a busy device dropped some sound, is no attack (%s Hz)",
    (hz) => {
      for (const from of [0.03, 0.045, 0.06, 0.08])
        for (const long of [0.01, 0.02]) {
          const found = notes((signal) => {
            for (let n = 0; n < 8; n += 2)
              signal.fill(
                0,
                Math.round((0.2 + n * 0.5 + from) * RATE),
                Math.round((0.2 + n * 0.5 + from + long) * RATE),
              );
          }, hz);
          expect(found, `from ${from} for ${long}`).toHaveLength(8);
          found.forEach((at, n) =>
            expect(Math.abs(at - EVERY[n]!)).toBeLessThan(6),
          );
        }
    },
  );

  it.each([
    ["sixteenths at 200, short", 0.075, 0.5],
    ["sixteenths at 200, long", 0.075, 0.75],
    ["sixteenths at 160, short", 0.094, 0.5],
    ["eighths at 200, long", 0.15, 0.85],
  ])(
    "picked notes with exact silence between them all count, as from a gated microphone: %s",
    (_, apart, part) => {
      const signal = new Float32Array(
        Math.round((0.3 + 24 * apart + 0.1) * RATE),
      );
      for (let n = 0; n < 24; n++) {
        const start = Math.round((0.3 + n * apart) * RATE);
        const long = apart * part;
        for (let i = 0; i < (long + 0.004) * RATE; i++) {
          const t = i / RATE;
          // Up in 1 ms, dying away, and let go over 4 ms.
          const level =
            Math.min(1, t / 0.001) *
            Math.exp(-t / 0.12) *
            Math.min(1, (long + 0.004 - t) / 0.004);
          for (let k = 1; k <= 6; k++)
            signal[start + i]! +=
              (0.25 * level * Math.sin(2 * Math.PI * 330 * k * t)) / k;
        }
      }
      const detector = new OnsetDetector({ sampleRate: RATE });
      const found: number[] = [];
      for (let i = 0; i < signal.length; i += 128)
        for (const { time } of detector.process(
          signal.subarray(i, i + 128),
          i / RATE,
        ))
          found.push(time);
      expect(found).toHaveLength(24);
      found.forEach((time, n) =>
        expect(Math.abs(time - 0.3 - n * apart)).toBeLessThan(0.005),
      );
    },
  );

  it("a note that starts as a hole ends, or after exact silence, is still heard", () => {
    // The sound drops out just before every other note and comes back with it.
    const late = notes((signal) => {
      for (let n = 2; n < 8; n += 2)
        signal.fill(
          0,
          Math.round((0.2 + n * 0.5 - 0.01) * RATE),
          Math.round((0.2 + n * 0.5) * RATE),
        );
    });
    expect(late).toHaveLength(8);
    // A digital instrument: nothing at all between its notes, which are cut short.
    const digital = notes((signal) => {
      for (let n = 0; n < 9; n++)
        signal.fill(
          0,
          Math.round((n ? 0.2 + (n - 1) * 0.5 + 0.1 : 0) * RATE),
          Math.round((0.2 + n * 0.5) * RATE),
        );
    });
    expect(digital).toHaveLength(8);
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

describe("createMidiNoteStream (pass 3 T-13)", () => {
  const run = (messages: number[][]) => {
    const stream = createMidiNoteStream();
    return messages
      .flatMap((m) => stream.read(m))
      .map((n) => `${n.type === "note-on" ? "on" : "off"}${n.midi}`);
  };
  it("passes notes through with no pedal", () => {
    expect(
      run([
        [0x90, 60, 100],
        [0x80, 60, 0],
      ]),
    ).toEqual(["on60", "off60"]);
  });
  it("holds released notes until the sustain pedal comes up", () => {
    expect(
      run([
        [0xb0, 64, 127],
        [0x90, 60, 100],
        [0x80, 60, 0],
        [0x90, 64, 100],
        [0x90, 64, 0],
        [0xb0, 64, 0],
      ]),
    ).toEqual(["on60", "on64", "off60", "off64"]);
  });
  it("keeps a key that is still down when the pedal comes up", () => {
    expect(
      run([
        [0xb0, 64, 127],
        [0x90, 60, 100],
        [0xb0, 64, 0],
        [0x80, 60, 0],
      ]),
    ).toEqual(["on60", "off60"]);
  });
  it("pairs on and off when a sustained key is struck again", () => {
    expect(
      run([
        [0xb0, 64, 127],
        [0x90, 60, 100],
        [0x80, 60, 0],
        [0x90, 60, 90],
        [0x80, 60, 0],
        [0xb0, 64, 0],
      ]),
    ).toEqual(["on60", "off60", "on60", "off60"]);
  });
  it("ends every held note on all notes off or all sound off", () => {
    expect(
      run([
        [0x90, 60, 100],
        [0x90, 67, 100],
        [0xb0, 123, 0],
      ]),
    ).toEqual(["on60", "on67", "off60", "off67"]);
    expect(
      run([
        [0xb0, 64, 127],
        [0x90, 60, 100],
        [0x80, 60, 0],
        [0xb0, 120, 0],
      ]),
    ).toEqual(["on60", "off60"]);
  });
  it("keeps channels apart and ignores other controllers", () => {
    expect(
      run([
        [0xb1, 64, 127],
        [0x90, 60, 100],
        [0x80, 60, 0],
        [0xb0, 1, 90],
      ]),
    ).toEqual(["on60", "off60"]);
  });
});
