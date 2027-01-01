import { describe, expect, it } from "vitest";
import type { TranscribedNote } from "@practice-lab/protocol";
import { pianoBeat, SURE } from "./piano-beat";
import { keyByAccidentals } from "../key";
import { oneHand } from "./ring";
import { songScore } from "../score";

/** A player who pushes and pulls: the seconds of each quarter, slowing at the end of every four bars. */
function player(beats: number, perBar: number, seconds: number) {
  const at = [0.5];
  for (let b = 0; b < beats; b++) {
    const phrase = (b % (perBar * 4)) / (perBar * 4);
    at.push(
      at[b]! +
        seconds *
          (1 +
            0.12 * Math.sin(phrase * 6.28) +
            0.3 * Math.max(0, phrase - 0.8)),
    );
  }
  return (quarter: number) => {
    const b = Math.min(beats - 1, Math.floor(quarter));
    return at[b]! + (quarter - b) * (at[b + 1]! - at[b]!);
  };
}
const note = (
  midi: number,
  time: number,
  duration: number,
): TranscribedNote => ({ midi, time, duration, velocity: 0.6 });

/** A waltz: the bass on one, chords on two and three, a tune in quarters and eighths over them. */
function waltz(bars = 24) {
  const when = player(bars * 3, 3, 0.55);
  const notes: TranscribedNote[] = [];
  const roots = [44, 49, 51, 44];
  const tune = [[0, 2, 2.5], [0, 1, 2], [0, 1.5, 2], [0]];
  for (let bar = 0; bar < bars; bar++) {
    const root = roots[bar % 4]!;
    const put = (midi: number, from: number, to: number) =>
      notes.push(
        note(
          midi,
          when(bar * 3 + from),
          when(Math.min(bars * 3, bar * 3 + to)) - when(bar * 3 + from),
        ),
      );
    put(root, 0, 1);
    for (const beat of [1, 2])
      for (const up of [12, 16, 19]) put(root + up, beat, beat + 0.8);
    tune[bar % 4]!.forEach((from, i, all) =>
      put(72 + [0, 1, 3, 5][(bar + i) % 4]!, from, all[i + 1] ?? 3),
    );
  }
  // One downbeat and one beat a bar heard in the sound, the way a tracker loses the inner beats of a rubato waltz.
  const heard = {
    beats: Array.from({ length: bars }, (_, b) => when(b * 3)),
    downbeats: Array.from({ length: bars }, (_, b) => when(b * 3)),
  };
  return { notes, heard, when, bars };
}

describe("pianoBeat", () => {
  it("finds the bars of a waltz played with a free tempo", () => {
    const { notes, heard, when, bars } = waltz();
    // Fast waltzes are read two bars to one of 6/8 too: every bar line is still one of the waltz's.
    const open = pianoBeat(notes, heard)!;
    expect([3, 6]).toContain(open.meter.beats);
    for (const d of open.downbeats.slice(0, -1))
      expect(
        Math.min(
          ...Array.from({ length: bars }, (_, b) => Math.abs(d - when(b * 3))),
        ),
      ).toBeLessThan(0.02);
    const beat = pianoBeat(notes, heard, {
      meter: { beats: 3, beatType: 4 },
    })!;
    expect(beat.meter).toEqual({ beats: 3, beatType: 4 });
    expect(beat.sure).toBeGreaterThan(SURE);
    const off = Array.from({ length: bars - 1 }, (_, b) =>
      Math.min(...beat.downbeats.map((d) => Math.abs(d - when(b * 3)))),
    );
    expect(Math.max(...off)).toBeLessThan(0.02);
    expect(beat.beats).toEqual([...beat.beats].sort((a, b) => a - b));
  });
  it("takes the musician's own beats in a bar", () => {
    const { notes, heard } = waltz();
    expect(
      pianoBeat(notes, heard, { meter: { beats: 6, beatType: 8 } })!.meter,
    ).toEqual({ beats: 6, beatType: 8 });
    expect(
      pianoBeat(notes, heard, { meter: { beats: 5, beatType: 4 } }),
    ).toBeNull();
  });
  it("says nothing of a handful of notes", () => {
    expect(pianoBeat([note(60, 0, 1), note(62, 1, 1)])).toBeNull();
  });
});

describe("songScore with a piano's own notes", () => {
  const { notes, heard } = waltz();
  const score = songScore(notes, null, null, {
    layout: "piano",
    piano: heard,
    meter: { beats: 3, beatType: 4 },
  });
  it("writes every note on its own beat, in time and key", () => {
    expect(score.meter).toEqual({ beats: 3, beatType: 4 });
    expect(score.unsure).toBeUndefined();
    const [right, left] = score.parts;
    expect(right!.notes.length + left!.notes.length).toBe(notes.length);
    // The bass on one, the chords on two and three.
    expect(
      new Set(left!.notes.filter((n) => n.midi < 55).map((n) => n.start % 36)),
    ).toEqual(new Set([0]));
  });
  it("keeps a note played again right away", () => {
    const again = [
      ...notes,
      note(84, notes[0]!.time, 0.1),
      note(84, notes[0]!.time + 0.25, 0.1),
    ];
    const count = (s: typeof score) =>
      s.parts.flatMap((p) => p.notes).filter((n) => n.midi === 84).length;
    expect(
      count(songScore(again, null, null, { layout: "piano", piano: heard })),
    ).toBe(2);
  });
  it("leaves the page without it as it was", () => {
    const usual = songScore(notes, null, null, { layout: "piano" });
    expect(usual.parts[1]!.notes.every((n) => n.midi < 60)).toBe(true);
    expect("unsure" in usual).toBe(false);
  });
});

describe("keyByAccidentals", () => {
  const scale = (root: number, steps: number[]) =>
    Array.from({ length: 28 }, (_, i) => ({
      midi: root + steps[i % 7]! + 12 * (Math.floor(i / 7) % 2),
      length: i % 7 === 0 ? 36 : 12,
    }));
  it("reads the signature from the notes, then major or minor", () => {
    expect(keyByAccidentals(scale(56, [0, 2, 4, 5, 7, 9, 11]))!.name).toBe(
      "Ab major",
    );
    expect(keyByAccidentals(scale(57, [0, 2, 3, 5, 7, 8, 10]))!.name).toBe(
      "A minor",
    );
  });
  it("needs a few bars of notes", () => {
    expect(
      keyByAccidentals(scale(60, [0, 2, 4, 5, 7, 9, 11]).slice(0, 10)),
    ).toBeNull();
  });
});

describe("oneHand", () => {
  const at = (start: number, length: number, midi = 60) => ({
    start,
    length,
    midi,
  });
  const lengths = (notes: ReturnType<typeof at>[]) =>
    oneHand(notes).map((n) => n.length);
  it("gives a chord let go unevenly one length, up to the next when it nearly gets there", () => {
    expect(
      lengths([
        at(0, 8, 60),
        at(0, 6, 64),
        at(12, 3, 60),
        at(12, 2, 64),
        at(24, 12),
      ]),
    ).toEqual([12, 12, 3, 3, 12]);
  });
  it("cuts a small overlap and keeps a held note", () => {
    expect(
      lengths([at(0, 14, 60), at(0, 36, 48), at(12, 12, 62), at(24, 12, 64)]),
    ).toEqual([12, 36, 12, 12]);
  });
});
