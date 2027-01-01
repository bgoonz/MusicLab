import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { walkingBass } from "./bass/bass";
import { bassLine } from "./bass/bass-lines";
import { GROOVES, COMPING } from "./patterns";
import { mulberry32 } from "../theory/random";
import { arrangeBar, initialArrangeState } from "./arrange";
import { feelFor } from "./feel";
import {
  energyAt,
  kickBass,
  pickWeighted,
  swingForTempo,
  variantWeights,
  walkingLine,
} from "./players";
import { parseRecordedGroove, recordedBar } from "./drums/recorded";
import {
  compBar,
  compNameFor,
  parseRecordedComp,
} from "./comping/recorded-comp";

const SOUNDS = resolve(
  __dirname,
  "../../../../apps/sandbox/public/sounds/ms-basic",
);
const json = (path: string) =>
  JSON.parse(readFileSync(resolve(SOUNDS, path), "utf8")) as unknown;
const pc = (midi: number) => ((midi % 12) + 12) % 12;

describe("energyAt and swingForTempo", () => {
  it("builds from the first pass to later ones and lifts into the top", () => {
    const first = energyAt({ index: 0, length: 12, pass: 0 });
    expect(energyAt({ index: 0, length: 12, pass: 1 })).toBeGreaterThan(first);
    expect(energyAt({ index: 11, length: 12, pass: 0 })).toBeGreaterThan(first);
    expect(energyAt()).toBeCloseTo(0.6);
  });
  it("evens swing out as the tempo rises, and leaves light swing alone", () => {
    expect(swingForTempo(1, 100)).toBe(1);
    expect(swingForTempo(1, 180)).toBeCloseTo(0.85);
    expect(swingForTempo(1, 300)).toBeLessThan(0.5);
    expect(swingForTempo(0.3, 300)).toBe(0.3);
    expect(swingForTempo(1)).toBe(1);
  });
});

describe("choosing patterns", () => {
  it("pickWeighted follows the weights", () => {
    const next = mulberry32(1);
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[pickWeighted([1, 0, 3], next)]!++;
    expect(counts[1]).toBe(0);
    expect(counts[2]! / counts[0]!).toBeGreaterThan(2.4);
    expect(pickWeighted([0, 0], next)).toBe(0);
  });
  it("avoids the last choice and favours a lead-in at the end of a phrase", () => {
    const patterns = [{ notes: 4 }, { notes: 5, leads: true }, { notes: 6 }];
    const after = variantWeights(patterns, {
      bar: 1,
      energy: 0.6,
      recent: [2],
    });
    expect(after[2]).toBeLessThan(after[1]!);
    const mid = variantWeights(patterns, { bar: 1, energy: 0.6, recent: [] });
    const end = variantWeights(patterns, { bar: 3, energy: 0.6, recent: [] });
    expect(end[1]! / end[2]!).toBeGreaterThan(mid[1]! / mid[2]!);
  });
});

describe("kickBass", () => {
  const funk = parseRecordedGroove(json("grooves/funk.json"))!;
  const pop = parseRecordedGroove(json("grooves/pop.json"))!;
  it("plays on the drummer's kicks, the root first, inside the bass register", () => {
    for (const [groove, style] of [
      [funk, "funk"],
      [pop, "pop"],
    ] as const) {
      for (let bar = 0; bar < 8; bar++) {
        const hits = recordedBar(groove, {
          bar,
          next: mulberry32(bar),
          noFill: true,
        });
        const notes = kickBass(
          hits,
          [{ symbol: "Cm7", beat: 0, beats: 4, next: "F7" }],
          { style, next: mulberry32(bar + 10) },
        );
        expect(notes.length).toBeGreaterThan(1);
        expect(pc(notes[0]!.midi)).toBe(0);
        expect(notes[0]!.beat).toBeLessThan(0.14);
        for (const note of notes) {
          expect(note.midi).toBeGreaterThanOrEqual(28);
          expect(note.midi).toBeLessThanOrEqual(60);
          if (note.played && !note.muted && note.velocity > 0.45)
            expect(
              hits.some(
                (h) =>
                  (h.drum === "kick" &&
                    Math.abs(Math.max(0, h.beat) - note.beat) < 0.01) ||
                  (h.drum === "snare" &&
                    Math.abs(h.beat + 0.5 - note.beat) < 0.01),
              ),
            ).toBe(true);
        }
        const kicks = hits.filter(
          (h) => h.drum === "kick" && h.velocity >= 0.45,
        );
        const onKick = kicks.filter((k) =>
          notes.some((n) => Math.abs(n.beat - Math.max(0, k.beat)) < 0.2),
        );
        expect(onKick.length / kicks.length).toBeGreaterThan(0.6);
      }
    }
  });
  it("plays each chord's root where it starts when a bar has two chords", () => {
    const hits = recordedBar(pop, {
      bar: 0,
      next: mulberry32(3),
      noFill: true,
    });
    const notes = kickBass(
      hits,
      [
        { symbol: "C", beat: 0, beats: 2, next: "G" },
        { symbol: "G", beat: 2, beats: 2, next: "Am" },
      ],
      { style: "pop", next: mulberry32(4) },
    );
    const second = notes.find((n) => n.chord === "G")!;
    expect(Math.abs(second.beat - 2)).toBeLessThan(0.14);
    expect(pc(second.midi)).toBe(7);
  });
  it("stays on the bass note of a slash chord, not on a fifth above it", () => {
    for (let bar = 0; bar < 12; bar++)
      for (const note of kickBass(
        recordedBar(pop, { bar, next: mulberry32(bar), noFill: true }),
        [{ symbol: "C/G", beat: 0, beats: 4, next: "C/G" }],
        { style: "pop", next: mulberry32(bar + 5) },
      ))
        if (note.velocity > 0.45) expect(pc(note.midi)).toBe(7);
  });
  it("answers a backbeat in funk with a slash chord's bass note too", () => {
    const heard = new Set<number>();
    for (let bar = 0; bar < 200; bar++)
      for (const note of kickBass(
        [
          { beat: 0, drum: "kick", velocity: 0.9 },
          { beat: 1, drum: "snare", velocity: 0.9 },
          { beat: 3, drum: "snare", velocity: 0.9 },
        ],
        [{ symbol: "C/G", beat: 0, beats: 4, next: "C/G" }],
        { style: "funk", next: mulberry32(bar) },
      ))
        heard.add(pc(note.midi));
    expect([...heard]).toEqual([7]);
  });
  it("returns nothing when there is no kick to follow", () => {
    expect(
      kickBass(
        [{ beat: 1, drum: "snare", velocity: 0.8 }],
        [{ symbol: "C", beat: 0, beats: 4, next: "F" }],
        { style: "pop", next: mulberry32(1) },
      ),
    ).toEqual([]);
  });
});

describe("walkingLine", () => {
  it("starts a new chord on its root and leans the way real lines do", () => {
    const next = mulberry32(7);
    const chords = ["Dm7", "G7", "Cmaj7", "A7"];
    let previous: number | undefined;
    let plain = 0;
    let moves = 0;
    let steps = 0;
    const bars = 400;
    for (let bar = 0; bar < bars; bar++) {
      const symbol = chords[bar % 4]!;
      const line = walkingLine(symbol, chords[(bar + 1) % 4]!, {
        previous,
        next,
      });
      const roots = { Dm7: 2, G7: 7, Cmaj7: 0, A7: 9 } as Record<
        string,
        number
      >;
      expect(pc(line[0]!.midi)).toBe(roots[symbol]);
      const sounded = line.filter((n) => !n.muted);
      if (line.length === 4) plain++;
      for (const note of sounded) {
        expect(note.midi).toBeGreaterThanOrEqual(28);
        expect(note.midi).toBeLessThanOrEqual(57);
        if (previous !== undefined && note.midi !== previous) {
          moves++;
          if (Math.abs(note.midi - previous) <= 2) steps++;
        }
        previous = note.midi;
      }
    }
    // FiloBass: 63% of bars are four quarter notes, 47.5% of moves are steps.
    expect(plain / bars).toBeGreaterThan(0.5);
    expect(plain / bars).toBeLessThan(0.8);
    expect(steps / moves).toBeGreaterThan(0.35);
  });
  it("plays in two when asked", () => {
    const line = walkingLine("C7", "C7", {
      twoFeel: true,
      next: mulberry32(2),
    });
    expect(line.map((n) => n.beat)).toEqual([0, 2]);
    expect(pc(line[0]!.midi)).toBe(0);
    expect(pc(line[1]!.midi)).toBe(7);
  });
  it("walkingBass takes an approach and a shape, and is unchanged without them", () => {
    expect(walkingBass("C7", "F7", { approach: "below" }).at(-1)! % 12).toBe(4);
    expect(walkingBass("C7", "F7", { approach: "above" }).at(-1)! % 12).toBe(6);
    expect(walkingBass("C7", "F7", { bar: 3 })).toEqual(
      walkingBass("C7", "F7", { bar: 3, shape: 3, approach: "fifth" }),
    );
  });
});

describe("recorded comping", () => {
  it("every shipped file parses, twelve bars each", () => {
    const manifest = json("manifest.json") as {
      comping: Record<string, string>;
    };
    expect(Object.keys(manifest.comping).sort()).toEqual(
      ["bossa", "funk", "jazz", "rock", "singer-songwriter"].sort(),
    );
    for (const path of Object.values(manifest.comping)) {
      const comp = parseRecordedComp(json(path))!;
      expect(comp.bars).toHaveLength(12);
      expect(compBar(comp, 13)).toBe(comp.bars[1]);
      for (const strum of comp.bars.flat()) {
        expect(strum.beat).toBeGreaterThanOrEqual(-0.25);
        expect(strum.beat).toBeLessThan(4);
        expect(Math.abs(strum.spread)).toBeLessThanOrEqual(0.08);
      }
    }
  });
  it("rejects anything that isn't a comping file", () => {
    expect(parseRecordedComp(null)).toBeNull();
    expect(parseRecordedComp({ version: 2, bars: [[]] })).toBeNull();
    expect(
      parseRecordedComp({ version: 1, bars: [[[5, 1, 0.5, 0, 0]]] }),
    ).toBeNull();
    expect(
      parseRecordedComp({ version: 1, bars: [[[0, 1, 0.5, 0, 9]]] }),
    ).toBeNull();
    expect(parseRecordedComp({ version: 1, bars: [[], [], []] })).toBeNull();
  });
  it("gives keys only the bossa, and a guitar all of them", () => {
    expect(compNameFor("rock", "electric-guitar")).toBe("rock");
    expect(compNameFor("rock", "piano")).toBeNull();
    expect(compNameFor("pop", "steel-guitar")).toBe("singer-songwriter");
    expect(compNameFor("swing", "piano")).toBeNull();
    expect(compNameFor("bossa", "piano")).toBe("bossa");
    expect(compNameFor("waltz", "electric-guitar")).toBeNull();
  });
});

describe("arrangeBar with live players", () => {
  const funk = parseRecordedGroove(json("grooves/funk.json"))!;
  const base = {
    beats: 4,
    feel: feelFor("funk", "funk"),
    groove: GROOVES.funk!,
    recorded: funk,
    comping: COMPING.funk ?? COMPING.sustain!,
    compingName: "funk",
    bass: "funk" as const,
    seed: "t",
  };
  const run = (players: boolean, extra: object = {}) => {
    let state = initialArrangeState();
    const bars = [];
    for (let bar = 0; bar < 8; bar++) {
      const result = arrangeBar(
        {
          ...base,
          ...extra,
          bar,
          segments: [{ symbol: bar % 2 ? "F7" : "Cm7", beat: 0, beats: 4 }],
          next: bar % 2 ? "Cm7" : "F7",
          players,
        },
        state,
      );
      state = result.state;
      bars.push(result.events);
    }
    return bars;
  };
  it("is repeatable, and the written parts are untouched by the new inputs", () => {
    expect(run(true)).toEqual(run(true));
    expect(run(false)).toEqual(
      run(false, { bpm: 200, form: { index: 0, length: 8, pass: 2 } }),
    );
  });
  it("puts most bass notes with a kick, and still plays the chord's root first", () => {
    let notes = 0;
    let onKick = 0;
    run(true).forEach((events, bar) => {
      const bass = events.filter((e) => e.role === "bass" && !e.muted);
      expect(pc(bass[0]!.notes![0]!)).toBe(bar % 2 ? 5 : 0);
      for (const note of bass) {
        notes++;
        if (
          events.some(
            (e) => e.drum === "kick" && Math.abs(e.beat - note.beat) < 0.05,
          )
        )
          onKick++;
      }
    });
    expect(onKick / notes).toBeGreaterThan(0.55);
  });
  it("plays a recorded guitarist's strums on the chart's own chord", () => {
    const comp = parseRecordedComp(json("comping/funk.json"))!;
    const bars = run(true, { recordedComp: comp, compGuitar: true });
    const strums = bars[0]!.filter((e) => e.role === "comp");
    expect(strums.length).toBe(
      comp.bars[0]!.filter((s) => s.beat < 3.4 || s.duration <= 0.6).length +
        comp.bars[0]!.filter((s) => s.beat >= 3.4 && s.duration > 0.6).length,
    );
    expect(strums.some((e) => (e.strum ?? 0) < 0)).toBe(true);
    for (const e of strums) expect(["Cm7", "F7"]).toContain(e.chord);
    // Keys leave the low-string notes out, and never strum upwards.
    const keys = run(true, { recordedComp: comp })[0]!.filter(
      (e) => e.role === "comp",
    );
    expect(keys.every((e) => (e.strum ?? 0) >= 0)).toBe(true);
  });
});

describe("the bass plays the chord's own third and fifth (bug hunt, 30 December)", () => {
  /** Every pitch class a line makes of a chord that carries on, over many draws. */
  const over = (
    symbol: string,
    line: (seed: number) => { midi: number; velocity: number }[],
  ) => {
    const heard = new Set<number>();
    for (let seed = 0; seed < 300; seed++)
      for (const note of line(seed)) heard.add(pc(note.midi));
    expect(heard, symbol).toContain(0);
    return heard;
  };
  const pop = parseRecordedGroove(json("grooves/pop.json"))!;
  const kicked = (symbol: string) =>
    over(symbol, (seed) =>
      kickBass(
        recordedBar(pop, { bar: seed, next: mulberry32(seed), noFill: true }),
        [{ symbol, beat: 0, beats: 4, next: symbol }],
        { style: "pop", next: mulberry32(seed + 1) },
      ),
    );
  const cells = (symbol: string) =>
    over(symbol, (bar) =>
      (["reggae", "motown", "boogie"] as const).flatMap((style) =>
        bassLine(style, symbol, symbol, { bar }),
      ),
    );

  it("on the kick and in the written cells", () => {
    for (const line of [kicked, cells]) {
      expect(line("Caug")).toContain(8);
      expect(line("Caug")).not.toContain(7);
      expect(line("Csus4")).toContain(5);
      expect(line("Csus2")).toContain(2);
      expect(line("C7b5")).toContain(6);
      for (const symbol of ["Csus4", "Csus2", "C5"]) {
        expect(line(symbol)).not.toContain(3);
        expect(line(symbol)).not.toContain(4);
      }
      expect(line("Cm7")).toContain(3);
      expect(line("C")).toContain(4);
    }
  });

  it("where a walking bar starts off its root", () => {
    const starts = (symbol: string) => {
      const heard = new Set<number>();
      for (let seed = 0; seed < 300; seed++)
        heard.add(
          pc(
            walkingLine(symbol, symbol, {
              held: true,
              next: mulberry32(seed),
            })[0]!.midi,
          ),
        );
      return [...heard].sort((a, b) => a - b);
    };
    expect(starts("Bm7b5")).toEqual([2, 5, 11]); // D F B, no F#
    expect(starts("Cdim7")).toEqual([0, 3, 6]);
    expect(starts("C7sus4")).toEqual([0, 5, 7]);
    expect(starts("C7")).toEqual([0, 4, 7]);
  });
});
