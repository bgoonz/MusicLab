import { describe, expect, it } from "vitest";
import { songPerformance } from "./performance";
import type { SongScore } from "../types";

const note = (
  start: number,
  midi: number,
  time: number,
  duration: number,
  velocity = 0.5,
) => ({ start, length: 12, midi, time, duration, velocity });
/** 4/4 at 60: a tick is a twelfth of a second, from second 1. */
const score: SongScore = {
  title: "",
  key: null,
  tempo: 60,
  meter: { beats: 4, beatType: 4 },
  pickup: 12,
  bars: 1,
  chords: [],
  sections: [],
  parts: [
    {
      name: "Right hand",
      clef: "treble",
      notes: [note(-12, 60, 0.02, 0.3, 0.9), note(0, 64, 1.05, 0.2)],
    },
    { name: "Left hand", clef: "bass", notes: [note(12, 60, 2, 0.5)] },
    {
      name: "Drums",
      clef: "percussion",
      notes: [],
      hits: [{ start: 0, drums: ["kick"], time: 0.97 }],
    },
  ],
  timeOf: (tick) => 1 + tick / 12,
};
const lengths = (options = {}) =>
  songPerformance(score, options)!.notes.map((n) =>
    n.seconds === undefined ? undefined : +n.seconds.toFixed(2),
  );

describe("songPerformance", () => {
  it("places every note and hit by its part, from the pickup on", () => {
    const { times, notes } = songPerformance(score)!;
    expect(times[0]).toEqual([0, 0]);
    expect(times.at(-1)).toEqual([1.25, 5]);
    expect(notes.map((n) => [n.part, n.at, n.midi, n.time])).toEqual([
      [0, 0, 60, 0.02],
      [0, 0.25, 64, 1.05],
      [1, 0.5, 60, 2],
      [2, 0.25, undefined, 0.97],
    ]);
  });
  it("keeps the lengths heard, or never shorter than the page's", () => {
    expect(lengths()).toEqual([0.3, 0.2, 0.5, undefined]);
    expect(lengths({ held: true })).toEqual([1, 1, 1, undefined]);
  });
  it("is nothing for a score with no recording", () => {
    expect(songPerformance({ ...score, timeOf: undefined })).toBeNull();
  });
});
