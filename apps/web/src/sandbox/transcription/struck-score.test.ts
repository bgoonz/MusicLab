import { expect, it } from "vitest";
import { songScore } from "../../../../../packages/sdk/src/song/score";

type Heard = { midi: number; time: number; duration: number; velocity: number };

const GM6 = [43, 52, 58, 62];
const AM = [57, 60, 64, 69];
const options = {
  layout: "chords" as const,
  strums: true,
  meter: { beats: 4, beatType: 4 as const },
  tempo: 120,
};

/** A strum as the model hears it: each string in two pieces, a few milliseconds apart. */
const strum = (time: number, chord: number[]): Heard[] =>
  chord.flatMap((midi, i) => {
    const at = time + i * 0.006;
    return [
      { midi, time: at, duration: 0.12, velocity: 0.8 },
      { midi, time: at + 0.13, duration: 0.28, velocity: 0.56 },
    ];
  });

it("a chord rolled slowly, string by string, has each string written when the host sends the sure attacks, and not without them", () => {
  // Four bars of strummed Gm6 (a strum every half second), then Am whose strings come in 100 ms apart, softly.
  const strummed = Array.from({ length: 16 }, (_, i) =>
    strum(i * 0.5, GM6),
  ).flat();
  const rolled = AM.map((midi, i) => ({
    midi,
    time: 8 + i * 0.1,
    duration: 8,
    velocity: 0.3,
  }));
  const notes = [...strummed, ...rolled];
  const pitchesAfterEight = (lines?: {
    solo: Heard[];
    melody: Heard[];
    bass: Heard[];
    struck?: Heard[];
  }) =>
    new Set(
      songScore(notes, null, null, { ...options, ...(lines ? { lines } : {}) })
        .parts.flatMap((part) => part.notes)
        .filter((n) => (n.time ?? 0) >= 8)
        .map((n) => n.midi),
    );
  // An older host (no `struck`): the chord once, held, as before.
  const without = pitchesAfterEight();
  expect(without.size).toBeLessThan(AM.length);
  const withStruck = pitchesAfterEight({
    solo: [],
    melody: [],
    bass: [],
    struck: notes,
  });
  expect([...withStruck].sort((a, b) => a - b)).toEqual(AM);
});
