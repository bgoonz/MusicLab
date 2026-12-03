import { describe, expect, it } from "vitest";
import { lineWidth, measureHidden, oneLine, parseHide } from "./score-layout";

describe("score display options", () => {
  it("hides the bar being played, or it and everything before it", () => {
    expect(parseHide("current")).toBe("current");
    expect(parseHide("nonsense")).toBeNull();
    // Nothing is hidden while stopped.
    expect(measureHidden("current", 0, -1)).toBe(false);
    expect([0, 1, 2, 3].map((m) => measureHidden("current", m, 2))).toEqual([false, false, true, false]);
    expect([0, 1, 2, 3].map((m) => measureHidden("played", m, 2))).toEqual([true, true, true, false]);
    expect(measureHidden(null, 2, 2)).toBe(false);
  });

  it("joins the lines of music into one, keeping key changes and lyrics", () => {
    const abc = "X:1\nT:Song\nM:4/4\nL:1/4\nK:C\nC D E F | G4 | % first line\nw:la la la la la\nK:G\nG A B c | d4 |]\nw:so so so so so";
    expect(oneLine(abc)).toBe("X:1\nT:Song\nM:4/4\nL:1/4\nK:C\nC D E F | G4 | [K:G] G A B c | d4 |]\nw:la la la la la so so so so so");
    // A tune with several voices keeps its own lines.
    expect(oneLine("X:1\nK:C\nV:1\nC D E F |\nV:2\nC, D, E, F, |")).toBeNull();
    // Continued lines, and a tune with no key, are fine.
    expect(oneLine("X:1\nK:C\nC D \\\nE F |")).toBe("X:1\nK:C\nC D E F |");
    expect(oneLine("C D E F")).toBe("C D E F");
  });

  it("makes room for every note on one line", () => {
    const short = lineWidth("X:1\nK:C\nC D E F |");
    const long = lineWidth("X:1\nK:C\n\"C\"C D E F | !p!G A B c | [K:G] d e f g | a4 |]\nw:ignored words here");
    // 13 notes and 4 bar lines; the chord symbol, dynamics, inline key and lyrics add nothing.
    expect(long).toBe(60 + 13 * 32 + 4 * 14);
    expect(short).toBe(60 + 4 * 32 + 14);
  });
});
