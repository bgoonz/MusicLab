import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Chord, Note } from "tonal";
import { describe, expect, it } from "vitest";
import { chordScale } from "./bass";
import { COMPING, GROOVES } from "../patterns";
import { mulberry32 } from "../../theory/random";
import { arrangeBar, initialArrangeState } from "../arrange";
import { feelFor } from "../feel";
import { chordKind, findPhrase, parseBassPhrases } from "./walking-phrases";

const SOUNDS = resolve(
  __dirname,
  "../../../../../apps/sandbox/public/sounds/ms-basic",
);
const json = (path: string) =>
  JSON.parse(readFileSync(resolve(SOUNDS, path), "utf8")) as unknown;
const walking = parseBassPhrases(json("bass-phrases/walking.json"))!;
const twoFeel = parseBassPhrases(json("bass-phrases/two-feel.json"))!;
const pc = (midi: number) => ((midi % 12) + 12) % 12;

describe("chordKind", () => {
  it("sorts chords into the families a bass line cares about", () => {
    expect(chordKind("Cmaj7")).toBe("maj");
    expect(chordKind("C6")).toBe("maj");
    expect(chordKind("C")).toBe("maj");
    expect(chordKind("C7")).toBe("dom");
    expect(chordKind("C7b9")).toBe("dom");
    expect(chordKind("Cm7")).toBe("min");
    expect(chordKind("Cm6")).toBe("min");
    expect(chordKind("Cm7b5")).toBe("half");
    expect(chordKind("Cdim7")).toBe("dim");
    expect(chordKind("C7sus4")).toBe("sus");
    expect(chordKind("C+")).toBe("aug");
    expect(chordKind("F7/A")).toBe("dom");
    expect(chordKind("nonsense")).toBeNull();
  });
});

describe("parseBassPhrases", () => {
  it("cuts the shipped files into many windows that start on their chord's bass", () => {
    for (const library of [walking, twoFeel]) {
      const windows = [...library.windows.values()].flat();
      expect(windows.length).toBeGreaterThan(500);
      for (const window of windows.slice(0, 400)) {
        expect(pc(window.notes[0]!.midi)).toBe(window.chords[0]!.bass);
        expect(Math.abs(window.notes[0]!.beat)).toBeLessThanOrEqual(0.2);
        expect(window.bars).toHaveLength(window.length);
      }
    }
  });
  it("rejects anything that isn't a phrase file", () => {
    expect(parseBassPhrases(null)).toBeNull();
    expect(parseBassPhrases({ version: 2, sessions: [] })).toBeNull();
    expect(parseBassPhrases({ version: 1, sessions: [] })).toBeNull();
    expect(
      parseBassPhrases({ version: 1, sessions: [{ id: "x", bars: 1 }] }),
    ).toBeNull();
  });
});

describe("findPhrase", () => {
  const charts = [
    ["Dm7", "G7", "Cmaj7", "A7"],
    ["C7", "F7", "C7", "C7", "F7", "F7", "C7", "C7", "G7", "F7", "C7", "G7"],
    ["Dm7b5", "G7", "Cm7", "Cm7"],
    ["Cm7", "F7", "Bbmaj7", "Ebmaj7", "Am7b5", "D7", "Gm7", "Gm7"],
  ];
  it("fits every bar of common charts, on the chart's chords, in the bass register", () => {
    for (const chords of charts) {
      const next = mulberry32(5);
      let recent: string[] = [];
      let previous: number | undefined;
      for (let bar = 0; bar < 32; ) {
        const at = (k: number) => chords[(bar + k) % chords.length]!;
        const choice = findPhrase(walking, {
          chords: [0, 1, 2, 3].map((k) => ({ beat: k * 4, symbol: at(k) })),
          bars: 4,
          after: (length) => at(length),
          previous,
          recent,
          bpm: 132,
          next,
        });
        expect(choice).not.toBeNull();
        const { notes, length } = choice!;
        // It starts on the root of the bar's chord.
        expect(pc(notes[0]!.midi)).toBe(pc(Number(walkingRoot(at(0)))));
        for (const note of notes) {
          expect(note.midi).toBeGreaterThanOrEqual(28);
          expect(note.midi).toBeLessThanOrEqual(57);
          // Notes on the beat belong to the chord's scale there.
          if (Math.abs(note.beat - Math.round(note.beat)) <= 0.15) {
            const symbol = at(
              Math.min(length - 1, Math.floor(Math.round(note.beat) / 4)),
            );
            const root = walkingRoot(symbol);
            const scale = chordScale(symbol).map((s) => (root + s) % 12);
            expect(scale).toContain(pc(note.midi));
          }
        }
        expect(recent.some((id) => choice!.bars.includes(id))).toBe(false);
        recent = [...recent, ...choice!.bars].slice(-32);
        previous = notes.at(-1)!.midi;
        bar += length;
      }
    }
  });
  it("finds nothing for a chord it can't read", () => {
    expect(
      findPhrase(walking, {
        chords: [{ beat: 0, symbol: "H7" }],
        bars: 1,
        after: () => "",
        next: mulberry32(1),
      }),
    ).toBeNull();
  });
});

const ROOTS: Record<string, number> = {
  C: 0,
  Db: 1,
  D: 2,
  Eb: 3,
  E: 4,
  F: 5,
  Gb: 6,
  G: 7,
  Ab: 8,
  A: 9,
  Bb: 10,
  B: 11,
};
function walkingRoot(symbol: string) {
  const name = /^[A-G][b#]?/.exec(symbol)![0];
  return ROOTS[name]!;
}

describe("arrangeBar with recorded walking phrases", () => {
  const chords = ["Dm7", "G7", "Cmaj7", "A7"];
  const run = (phrases: boolean, bars = 16) => {
    let state = initialArrangeState();
    const out = [];
    for (let bar = 0; bar < bars; bar++) {
      const result = arrangeBar(
        {
          bar,
          beats: 4,
          feel: feelFor("medium swing", "swing"),
          segments: [{ symbol: chords[bar % 4]!, beat: 0, beats: 4 }],
          next: chords[(bar + 1) % 4]!,
          groove: GROOVES.swing!,
          comping: COMPING.charleston!,
          compingName: "charleston",
          bass: "walking",
          bpm: 132,
          form: { index: bar % 8, length: 8, pass: Math.floor(bar / 8) },
          seed: "w",
          ...(phrases
            ? {
                bassPhrases: { walking, twoFeel },
                upcoming: [1, 2, 3].map((k) => [
                  { symbol: chords[(bar + k) % 4]!, beat: 0, beats: 4 },
                ]),
              }
            : {}),
        },
        state,
      );
      state = result.state;
      out.push(result.events.filter((e) => e.role === "bass"));
    }
    return out;
  };
  it("plays the recorded phrases, repeatably, and starts each bar on a tone of its chord", () => {
    const played = run(true);
    expect(played).toEqual(run(true));
    expect(played).not.toEqual(run(false));
    played.forEach((bass, bar) => {
      expect(bass.length).toBeGreaterThanOrEqual(2);
      // The root where a phrase starts; inside one, sometimes another tone of the chord (as played).
      const symbol = chords[bar % 4]!;
      const tones = Chord.get(symbol).notes.map((n) => Note.chroma(n));
      expect(tones).toContain(pc(bass[0]!.notes![0]!));
    });
    // The first pass is in two, mostly half notes; the second walks, mostly quarter notes.
    const count = (bars: typeof played) =>
      bars.reduce((sum, bass) => sum + bass.length, 0) / bars.length;
    expect(count(played.slice(0, 6))).toBeLessThan(3.2);
    expect(count(played.slice(8))).toBeGreaterThan(3.5);
  });
  it("walks by rule when the chart changes under a planned phrase", () => {
    let state = initialArrangeState();
    const input = (bar: number, symbol: string) => ({
      bar,
      beats: 4,
      feel: feelFor("medium swing", "swing"),
      segments: [{ symbol, beat: 0, beats: 4 }],
      next: "C7",
      groove: GROOVES.swing!,
      comping: null,
      bass: "walking" as const,
      bpm: 132,
      bassPhrases: { walking, twoFeel },
      upcoming: [1, 2, 3].map(() => [{ symbol: "C7", beat: 0, beats: 4 }]),
      form: { index: 8, length: 16, pass: 1 },
    });
    state = arrangeBar(input(0, "C7"), state).state;
    // Whatever was planned for bar 1 was for C7; an F7 there plays its own line from F.
    const bass = arrangeBar(input(1, "F7"), state).events.filter(
      (e) => e.role === "bass",
    );
    expect(pc(bass[0]!.notes![0]!)).toBe(5);
  });
  it("plans a phrase round a loop, and leads nowhere after its last bar", () => {
    const input = (bar: number, after: number[]) => ({
      bar,
      beats: 4,
      feel: feelFor("medium swing", "swing"),
      segments: [{ symbol: chords[bar % 4]!, beat: 0, beats: 4 }],
      next: chords[after[0]! % 4] ?? "",
      groove: GROOVES.swing!,
      comping: null,
      bass: "walking" as const,
      bpm: 132,
      bassPhrases: { walking, twoFeel },
      upcoming: after.map((b) => [
        { symbol: chords[b % 4]!, beat: 0, beats: 4 },
      ]),
      upcomingBars: after,
      form: { index: bar, length: 16, pass: 1 },
    });
    // Bars 4 to 7 loop: from bar 7 a phrase of several bars goes on at bar 4.
    let planned = 0;
    for (let i = 0; i < 40 && !planned; i++) {
      const { state } = arrangeBar(
        { ...input(7, [4, 5, 6, 7]), seed: `loop ${i}` },
        initialArrangeState(),
      );
      const plan = state.walkPlan ?? [];
      expect(plan.map((p) => p.bar)).toEqual([4, 5, 6].slice(0, plan.length));
      if (!plan.length) continue;
      planned++;
      const next = arrangeBar(input(4, [5, 6, 7, 4]), state);
      expect(next.state.walkPlan).toHaveLength(plan.length - 1);
    }
    expect(planned).toBe(1);
  });
});
