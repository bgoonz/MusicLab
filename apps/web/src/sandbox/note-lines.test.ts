import { noteFramesToTime, outputToNotesPoly } from "@spotify/basic-pitch";
import { describe, expect, it } from "vitest";
import {
  NOTES,
  SOLO,
  decodeLine,
  decodePoly,
  frameTime,
  type Posterior,
} from "./note-lines";

/** A made-up model output: notes as [midi, first frame, frames], with noise and an overtone above each. */
function output(
  list: [midi: number, from: number, frames: number][],
  length: number,
): Posterior {
  const p = {
    frames: new Float32Array(length * NOTES),
    onsets: new Float32Array(length * NOTES),
    length,
  };
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < p.frames.length; i++) p.frames[i] = random() * 0.12;
  for (const [midi, from, n] of list)
    for (let t = from; t < from + n; t++) {
      const held = 0.7 - 0.25 * ((t - from) / n) + random() * 0.08;
      p.frames[t * NOTES + midi - 21] = held;
      if (midi + 12 - 21 < NOTES)
        p.frames[t * NOTES + midi + 12 - 21] = held * 0.45;
      if (t - from < 3)
        p.onsets[t * NOTES + midi - 21] = [0.4, 0.8, 0.4][t - from]!;
    }
  return p;
}

describe("decodePoly", () => {
  it("gives the same notes as Basic Pitch's own decoder, in far less time", () => {
    const p = output(
      [
        [60, 10, 40],
        [64, 12, 60],
        [67, 12, 30],
        [60, 60, 50],
        [72, 130, 90],
        [48, 130, 160],
      ],
      320,
    );
    const rows = (a: Float32Array) =>
      Array.from({ length: p.length }, (_, t) => [
        ...a.subarray(t * NOTES, (t + 1) * NOTES),
      ]);
    const theirs = noteFramesToTime(
      outputToNotesPoly(rows(p.frames), rows(p.onsets), 0.25, 0.25, 5),
    )
      .map((n) =>
        [
          n.pitchMidi,
          n.startTimeSeconds.toFixed(3),
          n.durationSeconds.toFixed(3),
        ].join(" "),
      )
      .sort();
    const ours = decodePoly(p)
      .map((n) => [n.midi, n.time.toFixed(3), n.duration.toFixed(3)].join(" "))
      .sort();
    expect(ours).toEqual(theirs);
  });
});

describe("decodeLine", () => {
  it("follows one line, without its overtones, and hears a note played again", () => {
    const p = output(
      [
        [62, 10, 40],
        [64, 52, 40],
        [64, 93, 40],
        [67, 135, 80],
      ],
      260,
    );
    expect(decodeLine(p, SOLO).map((n) => n.midi)).toEqual([62, 64, 64, 67]);
  });
  it("keeps silence silent", () => {
    expect(decodeLine(output([], 200), SOLO)).toEqual([]);
  });
});

// One instrument alone comes with its own loudness, row by row (transcribe-worker.ts): the sound says
// when a note began and when it stopped, which the model gets wrong for low and for detached notes.
describe("a line alone, fitted to its sound", () => {
  const level = (length: number, shape: (t: number) => number) =>
    Float32Array.from({ length }, (_, t) => shape(t));
  /** A plucked note: at its loudest at once, 20 rows long, then damped to nothing in three. */
  const plucked = (from: number) => (t: number) =>
    t < from
      ? -70
      : t < from + 20
        ? -0.2 * (t - from)
        : t < from + 23
          ? [-10, -25, -45][t - from - 20]!
          : -70;

  it("starts a plucked note where its sound jumps and ends it where the sound dies, not at the next note", () => {
    // The model hears each note three rows late and going on until the next one starts.
    const p = output(
      [
        [45, 20, 40],
        [47, 60, 40],
      ],
      120,
    );
    const first = plucked(17);
    const second = plucked(57);
    const plain = decodeLine(p, SOLO);
    expect(plain.map((n) => n.midi)).toEqual([45, 47]);
    expect(plain[0]!.duration).toBeGreaterThan(0.4);
    const heard = decodeLine(
      { ...p, level: level(120, (t) => Math.max(first(t), second(t))) },
      SOLO,
    );
    expect(heard.map((n) => n.midi)).toEqual([45, 47]);
    expect(heard[0]!.time).toBeCloseTo(frameTime(17), 3);
    expect(heard[0]!.duration).toBeGreaterThan(0.2);
    expect(heard[0]!.duration).toBeLessThan(0.26);
    expect(heard[1]!.time).toBeCloseTo(frameTime(57), 3);
  });

  it("leaves a bowed or blown note where the model heard it start", () => {
    const p = output([[60, 30, 50]], 120);
    // The bow is heard from row 24 and the note swells for ten rows more: its start is the model's.
    const swell = level(120, (t) =>
      t < 24 ? -70 : Math.min(0, -30 + 3 * (t - 24)),
    );
    expect(decodeLine({ ...p, level: swell }, SOLO)[0]!.time).toBe(
      decodeLine(p, SOLO)[0]!.time,
    );
  });
});
