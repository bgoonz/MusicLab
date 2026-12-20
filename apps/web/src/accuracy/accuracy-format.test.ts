import { describe, expect, it } from "vitest";
import {
  andList,
  capital,
  figure,
  longDate,
  meetsTargets,
  octaveRange,
  plural,
  signed,
} from "./accuracy-format";
import { ACCURACY_TOOLS, hasAccuracyNote } from "./accuracy-tools";

describe("accuracy page helpers", () => {
  it("writes dates in words without a time zone", () => {
    expect(longDate("2026-12-15")).toBe("15 December 2026");
    expect(longDate("2026-01-05")).toBe("5 January 2026");
    expect(longDate("not a date")).toBe("not a date");
  });

  it("shows figures as stored, signs errors, and says so when there is nothing", () => {
    expect(figure(0.88, " cents")).toBe("0.88 cents");
    expect(figure(0)).toBe("0");
    expect(figure(null)).toBe("none");
    expect(signed(27.3)).toBe("+27.3");
    expect(signed(-26)).toBe("-26");
    expect(signed(0)).toBe("0");
    expect(signed(undefined)).toBe("none");
  });

  it("names octaves, counts and lists", () => {
    expect(octaveRange(4)).toBe("C4 to B4");
    expect(plural(1, "note")).toBe("1 note");
    expect(plural(5, "note")).toBe("5 notes");
    expect(andList(["a"])).toBe("a");
    expect(andList(["a", "b", "c"])).toBe("a, b and c");
    expect(capital("tap along")).toBe("Tap along");
  });

  it("judges a tuner row against the targets, and says nothing where there were no readings", () => {
    const targets = {
      rightNotePct: 99,
      octaveSlipsBelowPct: 0.5,
      medianCents: 2,
    };
    const row = { rightPct: 99.6, octaveSlipsPct: 0.3, medianCents: 0.9 };
    expect(meetsTargets(row, targets)).toBe(true);
    expect(meetsTargets({ ...row, rightPct: 98.9 }, targets)).toBe(false);
    expect(meetsTargets({ ...row, octaveSlipsPct: 0.5 }, targets)).toBe(false);
    expect(meetsTargets({ ...row, medianCents: 2.1 }, targets)).toBe(false);
    expect(
      meetsTargets(
        { rightPct: null, octaveSlipsPct: null, medianCents: null },
        targets,
      ),
    ).toBeNull();
  });

  it("knows which tools the page covers", () => {
    expect(hasAccuracyNote("chromatic-tuner")).toBe(true);
    expect(hasAccuracyNote("rhythm-reading")).toBe(true);
    expect(hasAccuracyNote("interval-ear")).toBe(false);
    expect(hasAccuracyNote(null)).toBe(false);
    expect(ACCURACY_TOOLS.map((t) => t.file)).toHaveLength(6);
  });
});
