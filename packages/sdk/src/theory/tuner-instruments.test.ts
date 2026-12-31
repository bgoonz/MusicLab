import { describe, expect, it } from "vitest";
import { frequencyOf, noteName } from "./tuning";
import {
  TUNER_INSTRUMENTS,
  nearestCourse,
  tunerInstrument,
} from "./tuner-instruments";

describe("tuner instruments", () => {
  it("lists each tuning once, with the usual open strings", () => {
    expect(
      new Set(TUNER_INSTRUMENTS.map((instrument) => instrument.id)).size,
    ).toBe(TUNER_INSTRUMENTS.length);
    for (const instrument of TUNER_INSTRUMENTS) {
      const names = instrument.courses.map((course) => course.name);
      expect(new Set(names).size, instrument.id).toBe(names.length);
    }
    expect(
      tunerInstrument("guitar")!.courses.map((course) => course.midi),
    ).toEqual([40, 45, 50, 55, 59, 64]);
    expect(tunerInstrument("bass-5")!.courses[0]).toMatchObject({
      name: "B",
      midi: 23,
    });
    expect(
      tunerInstrument("ukulele")!.courses.map((course) => course.midi),
    ).toEqual([67, 60, 64, 69]);
    expect(tunerInstrument("bb-wind")!.transpose).toBe("Bb");
    // The low saxes read an octave above the others in their key.
    const written = (id: string) =>
      noteName(48, { transpose: tunerInstrument(id)!.transpose });
    expect(
      ["bb-wind", "bb-tenor", "eb-wind", "eb-baritone"].map(written),
    ).toEqual(["D3", "D4", "A3", "A4"]);
    expect(tunerInstrument("chromatic")!.courses).toEqual([]);
    expect(tunerInstrument("nope")).toBeUndefined();
  });

  it("picks the nearest string and keeps it until another is clearly closer", () => {
    const guitar = tunerInstrument("guitar")!;
    // A little flat of the open A is still the A string.
    const flat = frequencyOf(45) * 2 ** (-30 / 1200);
    const found = nearestCourse(flat, guitar);
    expect(found!.course).toMatchObject({ name: "A", midi: 45 });
    expect(found!.cents).toBeCloseTo(-30, 5);
    // Halfway from A down to E, and a hair closer to E: stay on A until it is clearly E.
    const midpoint = frequencyOf(45) * 2 ** (-250 / 1200);
    const held = nearestCourse(midpoint, guitar, undefined, guitar.courses[1]);
    expect(held!.course.midi).toBe(45);
    const closerToE = frequencyOf(45) * 2 ** (-270 / 1200);
    expect(
      nearestCourse(closerToE, guitar, undefined, guitar.courses[1])!.course
        .midi,
    ).toBe(40);
    expect(nearestCourse(440, tunerInstrument("chromatic")!)).toBeNull();
  });
});
