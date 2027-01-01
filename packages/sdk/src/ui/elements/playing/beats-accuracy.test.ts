import { describe, expect, it, vi } from "vitest";

// The element modules extend HTMLElement; these tests only use their pure helpers.
vi.stubGlobal("HTMLElement", class {});
const { fitBeatLevels, nextBeatLevel, parseBeatLevels } =
  await import("./beats");
const { accuracyBand, accuracyText } = await import("./accuracy");

describe("<lab-beats editable> levels", () => {
  it("cycles normal → accent → silent → normal", () => {
    expect(nextBeatLevel(1)).toBe(2);
    expect(nextBeatLevel(2)).toBe(0);
    expect(nextBeatLevel(0)).toBe(1);
  });

  it("accents beat 1 by default and fits levels to the meter", () => {
    expect(fitBeatLevels(null, 4)).toEqual([2, 1, 1, 1]);
    expect(fitBeatLevels([], 3)).toEqual([2, 1, 1]);
    // A pattern given for fewer beats keeps its own first beat and adds normal beats.
    expect(fitBeatLevels([1, 2], 4)).toEqual([1, 2, 1, 1]);
    expect(fitBeatLevels([2, 0, 1, 0, 2], 3)).toEqual([2, 0, 1]);
    expect(fitBeatLevels([2, 7 as never, 0], 3)).toEqual([2, 1, 0]);
  });

  it("reads a levels attribute", () => {
    expect(parseBeatLevels("X.x-")).toEqual([2, 1, 1, 0]);
    expect(parseBeatLevels("> . . -")).toEqual([2, 1, 1, 0]);
    expect(parseBeatLevels("2101")).toEqual([2, 1, 0, 1]);
    expect(parseBeatLevels("X?")).toBeNull();
    expect(parseBeatLevels("")).toBeNull();
    expect(parseBeatLevels(null)).toBeNull();
  });
});

describe("<lab-accuracy> rows", () => {
  it("bands accuracy", () => {
    expect(accuracyBand(0, 0)).toBe("none");
    expect(accuracyBand(17, 20)).toBe("good");
    expect(accuracyBand(12, 20)).toBe("fair");
    expect(accuracyBand(11, 20)).toBe("weak");
  });

  it("says each row in words", () => {
    expect(
      accuracyText({ item: "m3", label: "minor 3rd", right: 7, total: 10 }),
    ).toEqual({ figure: "70%", spoken: "minor 3rd: 7 of 10 right" });
    expect(accuracyText({ item: "P5", right: 0, total: 0 })).toEqual({
      figure: "–",
      spoken: "P5: not asked yet",
    });
  });
});
