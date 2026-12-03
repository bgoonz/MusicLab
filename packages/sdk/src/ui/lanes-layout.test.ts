import { describe, expect, it } from "vitest";
import { currentIndex, formatTime, itemEnd, readLanes, timeNow } from "./lanes-layout";

const chords = [{ time: 0, text: "G" }, { time: 2, text: "C" }, { time: 4, end: 5, text: "D" }];

describe("lanes", () => {
  it("reads lanes, keeping good items in time order", () => {
    expect(readLanes([{ name: "Chords", items: [{ time: 2, text: "C" }, { time: 0, text: "G" }, { time: -1, text: "x" }, { time: 3 }, { time: 1, end: 0.5, text: "Am" }] }, {}])).toEqual([
      { name: "Chords", items: [{ time: 0, text: "G" }, { time: 1, text: "Am" }, { time: 2, text: "C" }] },
      { name: "Lane 2", items: [] },
    ]);
  });

  it("knows which item is sounding", () => {
    expect(itemEnd(chords, 0)).toBe(2);
    expect(itemEnd(chords, 2)).toBe(5);
    expect(itemEnd([{ time: 3, text: "last" }], 0)).toBe(7);
    expect([0, 1.9, 2, 4.5, 5, 6].map((t) => currentIndex(chords, t))).toEqual([0, 0, 1, 2, -1, -1]);
    expect(currentIndex(chords, -1)).toBe(-1);
  });

  it("moves the player's time on between its updates", () => {
    expect(timeNow({ time: 10, playing: true, rate: 0.5 }, 1000, 3000)).toBe(11);
    expect(timeNow({ time: 10, playing: false }, 1000, 3000)).toBe(10);
  });

  it("writes times the way people read them", () => {
    expect(formatTime(65.24)).toBe("1:05");
    expect(formatTime(65.24, true)).toBe("1:05.2");
    expect(formatTime(3)).toBe("0:03");
  });
});
