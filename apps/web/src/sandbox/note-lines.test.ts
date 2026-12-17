import { noteFramesToTime, outputToNotesPoly } from "@spotify/basic-pitch";
import { describe, expect, it } from "vitest";
import {
  NOTES,
  SOLO,
  decodeLine,
  decodePoly,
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
