import { describe, expect, it } from "vitest";
import { arrangeBar, initialArrangeState } from "./arrange";
import { bassLine, type BassNote } from "./bass/bass-lines";
import { FEELS } from "./feel";
import { COMPING, GROOVES, STYLES, fitBar, pattern } from "./patterns";
import { walkingLine } from "./players";
import { mulberry32, seedNumber } from "../theory/random";

const CHORDS = ["Cm7", "F7", "Bbmaj7", "C/E", "G7", "Am"];
const rounded = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) =>
    typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v,
  );
/** Styles whose groove has triplets: their fills changed on purpose (drummer.ts). */
const TRIPLET = new Set([
  "afro 6/8",
  "gospel",
  "slow blues",
  "shuffle",
  "blues",
]);

/** Sixteen bars of a style in one meter, on the grid but with every choice made. */
function band(style: string, beats: number) {
  const { groove, comping } = STYLES[style]!;
  let state = initialArrangeState();
  return Array.from({ length: 16 }, (_, bar) => {
    const symbol = CHORDS[bar % CHORDS.length]!;
    const next = CHORDS[(bar + 1) % CHORDS.length]!;
    const result = arrangeBar(
      {
        bar,
        beats,
        // Every third bar has two chords.
        segments:
          bar % 3 === 2
            ? [
                { symbol, beat: 0, beats: beats / 2 },
                { symbol: "D7", beat: beats / 2, beats: beats / 2 },
              ]
            : [{ symbol, beat: 0, beats }],
        next,
        feel: FEELS[style]!,
        groove: GROOVES[groove]!,
        comping: COMPING[comping]!,
        compingName: comping,
        bass: FEELS[style]!.bass,
        form: { index: bar, length: 16, pass: 0 },
        humanize: 0.5,
        seed: style,
      },
      state,
    );
    state = result.state;
    return result.events;
  });
}

describe("3/4 and 4/4 bars", () => {
  // The numbers stand for every note in these bars (31 December 2026). Changed a style on purpose? Put
  // the new ones in; a change to 5/4 or 6/8 alone must leave them as they are.
  it("are what they were before longer bars were filled", () => {
    const print = (beats: number) =>
      seedNumber(
        rounded(
          Object.keys(STYLES)
            .filter((style) => !TRIPLET.has(style))
            .map((style) => band(style, beats)),
        ),
      );
    const lines = (beats: number) =>
      seedNumber(
        rounded(
          Object.values(FEELS).map((feel) =>
            CHORDS.map((chord, bar) =>
              bassLine(feel.bass, chord, "F7", { beats, bar }),
            ),
          ),
        ),
      );
    expect([print(3), print(4), lines(2), lines(3), lines(4)]).toEqual([
      3980119808, 218306194, 2750639912, 1653781001, 4117988071,
    ]);
  });
});

describe("5/4, 6/8 and 7/8 bars", () => {
  it("are played to their end by the drums, the chords and the bass", () => {
    for (const beats of [5, 6, 7])
      for (const style of Object.keys(STYLES)) {
        const bars = band(style, beats);
        for (const role of ["drums", "bass", "comp"] as const) {
          // Off-beat rhythms (reggae, country) leave the fifth beat out, as they do the first.
          if (role === "comp" && beats === 5) continue;
          const late = bars.filter((events) =>
            events.some((e) => e.role === role && e.beat >= 4 - 0.01),
          );
          expect(late.length, `${style} ${beats} ${role}`).toBeGreaterThan(8);
        }
        for (const events of bars)
          for (const e of events) expect(e.beat).toBeLessThan(beats + 0.34);
      }
  });

  it("lead the bass into the next chord at the end of the bar, not after beat 4", () => {
    const line = bassLine("pop", "C", "F", { beats: 5, bar: 0 });
    expect(line.map((n) => n.beat)).toEqual([0, 1, 1.5, 2, 3, 3.5, 4, 4.5]);
    // The root holds the old lead-in's place, and the new one is a step or a fifth from F.
    expect(line[5]!.midi).toBe(line[0]!.midi);
    expect([4, 6, 0]).toContain(line.at(-1)!.midi % 12);
    line.forEach((note, i) =>
      expect(note.beat + note.duration).toBeLessThanOrEqual(
        (line[i + 1]?.beat ?? 5) + 1e-9,
      ),
    );
    expect(
      bassLine("two-beat", "C", "F", { beats: 6 }).map((n) => [
        n.beat,
        n.midi % 12,
      ]),
    ).toEqual([
      [0, 0],
      [2, 7],
      [4, 0],
    ]);
  });

  it("keep a two-feel walking bass going", () => {
    const two = (beats: number, next: number) =>
      walkingLine("C7", "F7", {
        beats,
        twoFeel: true,
        next: () => next,
      }).map((n) => n.beat);
    expect(two(4, 0.9)).toEqual([0, 2]);
    expect(two(4, 0.1)).toEqual([0, 2, 3]);
    expect(two(5, 0.9)).toEqual([0, 2, 4]);
    expect(two(6, 0.1)).toEqual([0, 2, 4, 5]);
  });

  it("play a tool's own pattern as it was written", () => {
    const own = pattern([{ beat: 0, drum: "kick" }], { beats: 4 });
    expect(fitBar(own, 6).events).toHaveLength(1);
    expect(fitBar(GROOVES.waltz!, 4).events).toEqual(
      GROOVES.waltz!.slice(0, 4).events,
    );
  });
});

describe("the bass is one line", () => {
  it("never rings into its next note or past its chord, however short the chord", () => {
    const line = (notes: BassNote[], beats: number, what: string) =>
      notes.forEach((note, i) => {
        expect(note.duration, what).toBeGreaterThan(0);
        expect(note.beat + note.duration, what).toBeLessThanOrEqual(
          (notes[i + 1]?.beat ?? beats) + 1e-3,
        );
      });
    for (const beats of [1.5, 2, 2.5, 3, 3.5, 4, 5, 6]) {
      for (const feel of Object.values(FEELS))
        for (let bar = 0; bar < 8; bar++)
          line(
            bassLine(feel.bass, "F7", "D7", { beats, bar }),
            beats,
            `${feel.bass} ${beats}`,
          );
      for (let seed = 0; seed < 40; seed++)
        for (const twoFeel of [true, false])
          line(
            walkingLine("F7", "D7", { beats, twoFeel, next: mulberry32(seed) }),
            beats,
            `walking ${beats}`,
          );
    }
  });
});
