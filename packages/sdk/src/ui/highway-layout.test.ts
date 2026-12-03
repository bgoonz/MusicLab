import { describe, expect, it } from "vitest";
import { isBlack, laneFor, noteBox, readNotes } from "./highway-layout";

describe("note highway layout", () => {
  it("puts lanes where <lab-keyboard> puts its keys", () => {
    // C4 to B4: seven white keys.
    const w = 100 / 7;
    expect(laneFor(60, 60, 71)).toEqual({ left: 0, width: w, black: false });
    expect(laneFor(62, 60, 71)).toEqual({ left: w, width: w, black: false });
    const cSharp = laneFor(61, 60, 71)!;
    expect(cSharp.black).toBe(true);
    expect(cSharp.left).toBeCloseTo(w * 0.7);
    expect(cSharp.width).toBeCloseTo(w * 0.6);
    expect(laneFor(72, 60, 71)).toBeNull();
    expect(laneFor(61, 61, 72)).toBeNull();
    expect([60, 61, 64, 66].map(isBlack)).toEqual([false, true, false, true]);
  });

  it("drops notes onto the bottom edge at their time", () => {
    // 200 px showing 2 seconds: 100 px a second.
    expect(noteBox({ time: 10, duration: 0.5 }, 10, 2, 200)).toEqual({ top: 150, height: 50 });
    expect(noteBox({ time: 11, duration: 0.5 }, 10, 2, 200)).toEqual({ top: 50, height: 50 });
    // Very short notes still show; notes too far ahead or long gone don't.
    expect(noteBox({ time: 10, duration: 0 }, 10, 2, 200)!.height).toBe(4);
    expect(noteBox({ time: 12.5, duration: 0.2 }, 10, 2, 200)).toBeNull();
    expect(noteBox({ time: 7, duration: 0.5 }, 10, 2, 200)).toBeNull();
  });

  it("reads notes given by name or number, in time order", () => {
    const toMidi = (p: number | string) => (typeof p === "number" ? p : p === "C4" ? 60 : null);
    expect(readNotes([{ time: 2, pitch: "C4", duration: 1, id: "a" }, { time: 1, pitch: 64 }, { time: 3, pitch: "Q" }], toMidi))
      .toEqual([{ time: 1, pitch: 64, duration: 0.2, id: 1 }, { time: 2, pitch: 60, duration: 1, id: "a" }]);
  });
});
