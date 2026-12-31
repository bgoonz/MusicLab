import { describe, expect, it } from "vitest";
import {
  isBlack,
  laneFor,
  noteBox,
  readNotes,
  placeOnNeck,
} from "./highway-layout";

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
    expect(noteBox({ time: 10, duration: 0.5 }, 10, 2, 200)).toEqual({
      top: 150,
      height: 50,
    });
    expect(noteBox({ time: 11, duration: 0.5 }, 10, 2, 200)).toEqual({
      top: 50,
      height: 50,
    });
    // Very short notes still show; notes too far ahead or long gone don't.
    expect(noteBox({ time: 10, duration: 0 }, 10, 2, 200)!.height).toBe(4);
    expect(noteBox({ time: 12.5, duration: 0.2 }, 10, 2, 200)).toBeNull();
    expect(noteBox({ time: 7, duration: 0.5 }, 10, 2, 200)).toBeNull();
  });

  it("reads notes given by name or number, in time order", () => {
    const toMidi = (p: number | string) =>
      typeof p === "number" ? p : p === "C4" ? 60 : null;
    expect(
      readNotes(
        [
          { time: 2, pitch: "C4", duration: 1, id: "a" },
          { time: 1, pitch: 64 },
          { time: 3, pitch: "Q" },
        ],
        toMidi,
      ),
    ).toEqual([
      { time: 1, pitch: 64, duration: 0.2, id: 1 },
      { time: 2, pitch: 60, duration: 1, id: "a" },
    ]);
  });
});

describe("notes on a fretboard", () => {
  const guitar = [40, 45, 50, 55, 59, 64];
  const midi = (p: number | string) => (typeof p === "number" ? p : null);

  it("places a pitch on the highest string that reaches it", () => {
    expect(placeOnNeck(64, guitar, 12)).toEqual({ string: 5, fret: 0 });
    expect(placeOnNeck(43, guitar, 12)).toEqual({ string: 0, fret: 3 });
    expect(placeOnNeck(76, guitar, 12)).toEqual({ string: 5, fret: 12 });
    expect(placeOnNeck(77, guitar, 12)).toBeNull();
    expect(placeOnNeck(39, guitar, 12)).toBeNull();
  });

  it("keeps a given string and fret, filling in the pitch", () => {
    const neck = { tuning: guitar, frets: 12 };
    expect(readNotes([{ time: 1, string: 3, fret: 2 }], midi, neck)).toEqual([
      { time: 1, pitch: 57, duration: 0.2, id: 0, string: 3, fret: 2 },
    ]);
    expect(readNotes([{ time: 1, pitch: 64 }], midi, neck)[0]).toMatchObject({
      string: 5,
      fret: 0,
    });
    // Off the neck, or a string it doesn't have: left out.
    expect(
      readNotes(
        [
          { time: 1, string: 6, fret: 0 },
          { time: 2, string: 0, fret: 13 },
          { time: 3, pitch: 90 },
        ],
        midi,
        neck,
      ),
    ).toEqual([]);
  });

  it("reads a banjo's short fifth string as the fretboard does", () => {
    // tuning="G4 D3 G3 B3 D4" starts="5 0 0 0 0": the fifth string sounds G4 at fret 5.
    const neck = {
      tuning: [67, 50, 55, 59, 62],
      frets: 12,
      starts: [5, 0, 0, 0, 0],
    };
    const show = (note: object) =>
      readNotes([{ time: 1, ...note }], midi, neck).map(
        ({ pitch, string, fret }) => [pitch, string, fret],
      );
    expect(show({ string: 0, fret: 7 })).toEqual([[69, 0, 7]]);
    expect(show({ string: 0, fret: 5 })).toEqual([[67, 0, 5]]);
    expect(show({ string: 0, fret: 3 })).toEqual([]); // no string there
    expect(show({ pitch: 75 })).toEqual([]); // D#5 is past the last fret
    expect(show({ pitch: 74 })).toEqual([[74, 4, 12]]);
    expect(placeOnNeck(69, [67], 12, [5])).toEqual({ string: 0, fret: 7 });
    expect(placeOnNeck(66, [67], 12, [5])).toBeNull();
  });

  it("needs a pitch without a fretboard", () => {
    expect(readNotes([{ time: 1, string: 3, fret: 2 }], midi)).toEqual([]);
  });
});
