import { describe, expect, it } from "vitest";
import {
  checkIsolation,
  isolationFromKey,
  isolationKey,
  sameIsolation,
  barStep,
  clefBoxes,
  pressedClef,
  shortName,
  staveList,
  staveShown,
  stopFor,
} from "./sheet-staves";

const ensemble = staveList(["Voice", "Piano"], [1, 2]);

describe("staveList", () => {
  it("names one stave by its part, two as upper and lower, more by number", () => {
    expect(ensemble).toEqual([
      { part: 0, staff: 0, name: "Voice" },
      { part: 1, staff: 0, name: "Piano, upper staff" },
      { part: 1, staff: 1, name: "Piano, lower staff" },
    ]);
    expect(staveList(["Organ"], [3]).map((s) => s.name)).toEqual([
      "Organ, staff 1",
      "Organ, staff 2",
      "Organ, staff 3",
    ]);
  });
  it("counts a part with no staves as one", () => {
    expect(staveList(["A"], [0])).toHaveLength(1);
  });
});

describe("checkIsolation", () => {
  it("keeps a part or a stave of a two-stave part", () => {
    expect(checkIsolation({ part: 1 }, ensemble)).toEqual({ part: 1 });
    expect(checkIsolation({ part: 1, staff: 1 }, ensemble)).toEqual({
      part: 1,
      staff: 1,
    });
  });
  it("keeps a one-stave part's stave as the part", () => {
    expect(checkIsolation({ part: 0, staff: 0 }, ensemble)).toEqual({
      part: 0,
    });
  });
  it("drops what the score hasn't got, and what would show everything", () => {
    expect(checkIsolation(null, ensemble)).toBeNull();
    expect(checkIsolation({ part: 5 }, ensemble)).toBeNull();
    expect(checkIsolation({ part: 1, staff: 4 }, ensemble)).toBeNull();
    // A piano on its own: the whole part is the whole score, a hand isn't.
    const piano = staveList(["Piano"], [2]);
    expect(checkIsolation({ part: 0 }, piano)).toBeNull();
    expect(checkIsolation({ part: 0, staff: 0 }, piano)).toEqual({
      part: 0,
      staff: 0,
    });
    expect(checkIsolation({ part: 0 }, staveList(["Flute"], [1]))).toBeNull();
  });
});

describe("staveShown", () => {
  it("shows every stave, a part's staves, or one stave", () => {
    const shown = (isolation: Parameters<typeof staveShown>[1]) =>
      ensemble
        .filter((stave) => staveShown(stave, isolation))
        .map((s) => s.name);
    expect(shown(null)).toHaveLength(3);
    expect(shown({ part: 1 })).toEqual([
      "Piano, upper staff",
      "Piano, lower staff",
    ]);
    expect(shown({ part: 1, staff: 1 })).toEqual(["Piano, lower staff"]);
  });
});

describe("isolation keys", () => {
  it("round-trips through a list value", () => {
    for (const isolation of [null, { part: 2 }, { part: 1, staff: 0 }])
      expect(isolationFromKey(isolationKey(isolation))).toEqual(isolation);
    expect(isolationFromKey("nonsense")).toBeNull();
    expect(isolationFromKey(undefined)).toBeNull();
  });
  it("compares", () => {
    expect(sameIsolation(null, null)).toBe(true);
    expect(sameIsolation({ part: 1 }, { part: 1 })).toBe(true);
    expect(sameIsolation({ part: 1 }, { part: 1, staff: 0 })).toBe(false);
    expect(sameIsolation(null, { part: 0 })).toBe(false);
  });
});

describe("the clefs' buttons", () => {
  const staves = (gap: number, height = 40) =>
    [0, 1, 2].map((i) => {
      const top = 100 + i * (height + gap);
      return { left: 90, top, bottom: top + height };
    });
  it("reach from the names to the clef's right, and are a finger tall", () => {
    const boxes = clefBoxes(staves(30, 24), 20, 6);
    expect(boxes[1]).toEqual({
      left: 20,
      top: 144,
      width: 90 + 3.6 * 6 - 20,
      height: 44,
    });
    // With no names, still a finger wide.
    expect(
      clefBoxes([{ left: 12, top: 10, bottom: 34 }], 12, 6)[0]!.width,
    ).toBe(44);
  });
  it("never overlap where the staves are close", () => {
    const boxes = clefBoxes(staves(8, 24), 0, 6);
    for (const i of [1, 2])
      expect(boxes[i]!.top).toBeGreaterThanOrEqual(
        boxes[i - 1]!.top + boxes[i - 1]!.height,
      );
  });
  it("ask for their stave alone, and on the one shown alone for all of them", () => {
    const left = { part: 1, staff: 1 };
    expect(pressedClef(null, left)).toEqual(left);
    expect(pressedClef({ part: 0 }, left)).toEqual(left);
    expect(pressedClef(left, left)).toBeNull();
    expect(pressedClef({ part: 1 }, left)).toBeNull();
  });
});

describe("shortName", () => {
  it("keeps a short name and cuts the long words of a long one", () => {
    expect(shortName("Violin I")).toBe("Violin I");
    expect(shortName("Violoncello II")).toBe("Vio. II");
    expect(shortName("Alto Saxophone")).toBe("Alto Sax.");
  });
});

describe("barStep", () => {
  // Bars 0 1 | 0 1 | 2, two steps in each: a repeat unrolled.
  const steps = [0, 0, 1, 1, 0, 0, 1, 1, 2, 2].map((measure) => ({ measure }));
  const all = { first: 0, end: steps.length };
  it("goes to the next time a repeated bar comes, else its first", () => {
    expect(barStep(steps, all, 1, 0)).toBe(2);
    expect(barStep(steps, all, 1, 5)).toBe(6);
    expect(barStep(steps, all, 0, 9)).toBe(0);
    // The bar playing: back to its start.
    expect(barStep(steps, all, 2, 9)).toBe(8);
  });
  it("finds none outside the bars that play", () => {
    expect(barStep(steps, { first: 0, end: 8 }, 2, 0)).toBe(-1);
  });
});

describe("stopFor", () => {
  it("maps a step to the cursor's last stop at or before it", () => {
    // Steps at 0, 1/8, 1/4, 3/8; with the bass hidden the cursor only stops at 0 and 1/4.
    const stops = [0, 0.25];
    expect([0, 0.125, 0.25, 0.375].map((at) => stopFor(stops, at))).toEqual([
      0, 0, 1, 1,
    ]);
  });
  it("matches every step when nothing is hidden", () => {
    const steps = [0, 0.25, 0.5, 0.75, 1, 1.25];
    steps.forEach((at, i) => expect(stopFor(steps, at)).toBe(i));
  });
  it("puts a step before the first stop on the first", () => {
    expect(stopFor([0.5, 1], 0)).toBe(0);
    expect(stopFor([], 3)).toBe(0);
  });
});
