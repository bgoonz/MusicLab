import { describe, expect, it } from "vitest";
import {
  checkIsolation,
  isolationFromKey,
  isolationKey,
  sameIsolation,
  staveAt,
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

describe("staveAt", () => {
  // Two systems of a grand staff with a voice above: 40 px staves, 30 px apart, 80 px between systems.
  const system = (top: number) => [
    { part: 0, staff: 0, top, bottom: top + 40 },
    { part: 1, staff: 0, top: top + 70, bottom: top + 110 },
    { part: 1, staff: 1, top: top + 140, bottom: top + 180 },
  ];
  const bands = [...system(100), ...system(360)];

  it("finds the stave a tap is on, or near", () => {
    expect(staveAt(bands, 120)).toEqual({ part: 0, staff: 0 });
    expect(staveAt(bands, 250)).toEqual({ part: 1, staff: 1 });
    expect(staveAt(bands, 140 + 360 - 100 + 20)).toEqual({ part: 1, staff: 0 });
  });
  it("gives a tap between two staves to the nearer", () => {
    expect(staveAt(bands, 145)).toEqual({ part: 0, staff: 0 });
    expect(staveAt(bands, 165)).toEqual({ part: 1, staff: 0 });
  });
  it("finds nothing over the title or far from any stave", () => {
    expect(staveAt(bands, 20)).toBeNull();
    expect(staveAt(bands, 100, 5)).toEqual({ part: 0, staff: 0 });
    expect(staveAt(bands, 90, 5)).toBeNull();
    expect(staveAt([], 50)).toBeNull();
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
