import { describe, expect, it } from "vitest";
import { noteSeconds, performed, type Step } from "../../score/sheet-timing";
import { songPerformance } from "./performance";
import { songScore } from "../score";
import type { SongScore } from "../types";

/** A bar and a half of a band at a beat of half a second, after a pickup of one beat; the second bar slows down. */
const timeOf = (tick: number) =>
  1 + (tick <= 48 ? tick / 24 : 2 + (tick - 48) / 20);
const score: SongScore = {
  title: "",
  key: null,
  tempo: 120,
  meter: { beats: 4, beatType: 4 },
  pickup: 12,
  bars: 2,
  timeOf,
  chords: [],
  sections: [],
  parts: [
    {
      name: "Guitar",
      clef: "treble",
      notes: [
        // Cut short: a quarter on the page, struck a little late.
        { start: 0, length: 12, midi: 64, time: 1.03, duration: 0.1 },
        // Rings past what the page has.
        { start: 12, length: 6, midi: 67, time: 1.48, duration: 0.9 },
        // A chord the page holds, not heard one by one.
        { start: 24, length: 24, midi: 60 },
      ],
    },
    {
      name: "Bass",
      clef: "bass",
      notes: [{ start: 0, length: 24, midi: 64, time: 0.99, duration: 0.8 }],
    },
    {
      name: "Drums",
      clef: "percussion",
      notes: [],
      hits: [
        { start: 0, drums: ["kick", "hat"], time: 1.01 },
        { start: 12, drums: ["snare"] },
      ],
    },
  ],
};
const secondsOf = (held: boolean) =>
  songPerformance(score, { held })!
    .notes.filter((n) => n.part! < 2)
    .map((n) => +n.seconds!.toFixed(3));

describe("how a band's page was played (31 December 2026: heard lengths beat the page's on 11 of 11 recordings)", () => {
  it("a band's notes last as long as they were heard; a piano's never less than the page has them", () => {
    expect(secondsOf(false)).toEqual([0.1, 0.9, 0.8]);
    expect(secondsOf(true)).toEqual([0.5, 0.9, 1]);
  });

  it("gives every note its own part, so two instruments on one pitch keep their own timing", () => {
    const { notes } = songPerformance(score)!;
    const same = notes.filter((n) => n.midi === 64);
    expect(same.map((n) => [n.part, n.time])).toEqual([
      [0, 1.03],
      [1, 0.99],
    ]);
    expect(new Set(same.map((n) => n.at)).size).toBe(1);
  });

  it("has a drum hit at its own moment, and leaves out what wasn't heard by itself", () => {
    const { notes } = songPerformance(score)!;
    expect(
      notes.filter((n) => n.part === 2).map((n) => [n.midi, n.time]),
    ).toEqual([[undefined, 1.01]]);
    expect(notes.some((n) => n.midi === 60)).toBe(false);
  });

  it("follows the player's beat from the pickup to the last bar line", () => {
    const { times } = songPerformance(score)!;
    expect(times[0]).toEqual([0, timeOf(-12)]);
    expect(times.at(-1)![0]).toBeCloseTo((12 + 96) / 48);
    expect(times.at(-1)![1]).toBeCloseTo(timeOf(96));
    expect(times.every(([, s], i) => !i || s > times[i - 1]![1])).toBe(true);
  });

  it("is what the page's player takes: a note late and short as it was, one not heard as the page has it", () => {
    const step = (at: number, midi: number, length: number): Step => ({
      at,
      bpm: 120,
      measure: 1,
      notes: [{ midi, length, part: 0 }],
    });
    const guitar = { ...score, parts: [score.parts[0]!] };
    const [first, , held] = performed(
      [step(0.25, 64, 0.25), step(0.5, 67, 0.125), step(0.75, 60, 0.5)],
      songPerformance(guitar)!,
    );
    expect(first!.time + first!.notes[0]!.late!).toBeCloseTo(1.03);
    expect(noteSeconds(first!, first!.notes[0]!)).toBeCloseTo(0.1);
    expect(held!.notes[0]!.late).toBeUndefined();
    expect(noteSeconds(held!, held!.notes[0]!)).toBeCloseTo(1);
  });

  it("is nothing for a score that wasn't written from a recording", () => {
    const { timeOf: _, ...typed } = score;
    expect(songPerformance(typed)).toBeNull();
  });

  it("takes a band's page as Song Studio writes it, every heard note once", () => {
    const line = (id: string, midi: number) => ({
      id,
      notes: Array.from({ length: 32 }, (_, i) => ({
        midi: midi + (i % 3) * 2,
        time: 0.5 + i * 0.5 + (i % 2) * 0.02,
        duration: i % 2 ? 0.12 : 0.45,
        velocity: 0.8,
        confidence: 1,
      })),
    });
    const instruments = [line("flutes", 72), line("electric_bass", 40)];
    const drums = Array.from({ length: 32 }, (_, i) => ({
      drum: i % 2 ? ("snare" as const) : ("kick" as const),
      time: 0.5 + i * 0.5,
      strength: 1,
    }));
    const page = songScore(
      instruments.flatMap((i) => i.notes),
      null,
      null,
      { instruments, drums },
    )!;
    const played = songPerformance(page)!;
    const of = (part: number) => played.notes.filter((n) => n.part === part);
    expect(page.parts.map((p) => p.name)).toHaveLength(3);
    for (const [part, own] of instruments.entries()) {
      expect(of(part).map((n) => n.time)).toEqual(own.notes.map((n) => n.time));
      expect(of(part).map((n) => n.seconds)).toEqual(
        own.notes.map((n) => n.duration),
      );
    }
    expect(of(2)).toHaveLength(32);
  });
});
