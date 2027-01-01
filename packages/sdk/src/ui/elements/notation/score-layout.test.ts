import { describe, expect, it } from "vitest";
import {
  barsPerLine,
  lineWidth,
  measureHidden,
  oneLine,
  parseHide,
  wrapLines,
  scoreBeatSeconds,
  scorePosition,
} from "./score-layout";

describe("score display options", () => {
  it("hides the bar being played, or it and everything before it", () => {
    expect(parseHide("current")).toBe("current");
    expect(parseHide("nonsense")).toBeNull();
    // Nothing is hidden while stopped.
    expect(measureHidden("current", 0, -1)).toBe(false);
    expect([0, 1, 2, 3].map((m) => measureHidden("current", m, 2))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect([0, 1, 2, 3].map((m) => measureHidden("played", m, 2))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(measureHidden(null, 2, 2)).toBe(false);
  });

  it("joins the lines of music into one, keeping key changes and lyrics", () => {
    const abc =
      "X:1\nT:Song\nM:4/4\nL:1/4\nK:C\nC D E F | G4 | % first line\nw:la la la la la\nK:G\nG A B c | d4 |]\nw:so so so so so";
    expect(oneLine(abc)).toBe(
      "X:1\nT:Song\nM:4/4\nL:1/4\nK:C\nC D E F | G4 | [K:G] G A B c | d4 |]\nw:la la la la la so so so so so",
    );
    // A tune with several voices keeps its own lines.
    expect(oneLine("X:1\nK:C\nV:1\nC D E F |\nV:2\nC, D, E, F, |")).toBeNull();
    // Continued lines, and a tune with no key, are fine.
    expect(oneLine("X:1\nK:C\nC D \\\nE F |")).toBe("X:1\nK:C\nC D E F |");
    expect(oneLine("C D E F")).toBe("C D E F");
  });

  it("makes room for every note on one line", () => {
    const short = lineWidth("X:1\nK:C\nC D E F |");
    const long = lineWidth(
      'X:1\nK:C\n"C"C D E F | !p!G A B c | [K:G] d e f g | a4 |]\nw:ignored words here',
    );
    // 13 notes and 4 bar lines; the chord symbol, dynamics, inline key and lyrics add nothing.
    expect(long).toBe(60 + 13 * 32 + 4 * 14);
    expect(short).toBe(60 + 4 * 32 + 14);
  });

  describe("on a phone, crowded music goes on several lines", () => {
    const head = "X:1\nM:4/4\nL:1/8\nK:C clef=treble\n";
    const bars = (n: number, bar: string) =>
      head + Array(n).fill(bar).join(" | ") + " |]";
    // About what <lab-score> has for its music on a 390px phone (its width ÷ scale, less a margin).
    const phone = 243;

    it("keeps music that fits one line on one line", () => {
      expect(barsPerLine(bars(4, "C2 D2 E4"), phone)).toBeNull();
      // Wait-Mode Play-Along's right hand: four plain bars.
      expect(
        barsPerLine(
          "X:1\nM:4/4\nL:1/4\nK:C\nC D E F | G2 E2 | F E D G | C4 |]",
          phone,
        ),
      ).toBeNull();
      // Two bars never wrap, however busy.
      expect(barsPerLine(bars(2, "CDEF GABc"), phone)).toBeNull();
    });

    it("splits a long passage into even lines of at least two bars, three lines at most", () => {
      // Eight bars of quarters and halves: 4 + 4.
      expect(barsPerLine(bars(8, "C2 D2 E4"), phone)).toBe(4);
      // Eight busy bars: 3 + 3 + 2, never four lines of two.
      expect(barsPerLine(bars(8, "C2D A2 BB c3d z1e"), phone)).toBe(3);
      // Four busy bars: 2 + 2.
      expect(barsPerLine(bars(4, "CDEF GABc"), phone)).toBe(2);
    });

    it("leaves lyrics and several voices alone", () => {
      expect(
        barsPerLine(bars(8, "C2 D2 E4") + "\nw:" + "la ".repeat(24), phone),
      ).toBeNull();
      expect(
        barsPerLine(
          "X:1\nK:C\nV:1\n" +
            Array(8).fill("CDEF GABc").join(" | ") +
            "\nV:2\nC,8 |",
          phone,
        ),
      ).toBeNull();
    });

    it("breaks the music after every few bar lines, the lines a little closer", () => {
      expect(wrapLines(bars(5, "C2 D2 E4"), 2)).toBe(
        `X:1\nM:4/4\nL:1/8\n%%staffsep 24\nK:C clef=treble\nC2 D2 E4 | C2 D2 E4 |\nC2 D2 E4 | C2 D2 E4 |\nC2 D2 E4 |]`,
      );
      // A bar line inside a chord symbol or an inline field isn't one; repeats and endings stay with their bars.
      expect(
        wrapLines('X:1\nK:C\n|: "C|x"C D | [K:G] E F :| [1 G A | B c |]', 2),
      ).toBe(
        'X:1\n%%staffsep 24\nK:C\n|: "C|x"C D | [K:G] E F :|\n[1 G A | B c |]',
      );
      // Its own lines are joined first.
      expect(wrapLines("X:1\nK:C\nC D |\nE F |\nG A |", 3)).toBe(
        "X:1\n%%staffsep 24\nK:C\nC D | E F | G A |",
      );
    });
  });
});

describe("a score on the clock", () => {
  it("follows 6/8 by the place in the bar: the clock counts six, the score two", () => {
    const at = (bar: number, beat: number) =>
      scorePosition({ bar, beat, beats: 6 }, 0, 2);
    expect(at(0, 0)).toBe(0);
    expect(at(0, 3)).toBe(1);
    expect(at(0, 5)).toBeLessThan(2);
    expect(at(1, 0)).toBe(2);
    expect(scorePosition({ bar: 3, beat: 2.5, beats: 4 }, 2, 4)).toBe(6.5);
  });

  it("times a 6/8 beat as a dotted quarter of the clock tempo", () => {
    expect(scoreBeatSeconds(60, { num: 6, den: 8 }, 2)).toBe(1.5);
    expect(scoreBeatSeconds(60, { num: 4, den: 4 }, 4)).toBe(1);
    expect(scoreBeatSeconds(120, { num: 2, den: 2 }, 2)).toBe(1);
  });
});
