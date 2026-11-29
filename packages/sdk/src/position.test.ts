import { describe, expect, it } from "vitest";
import { positionAt, ticksPerBar, ticksPerBeat } from "./position";

const PPQ = 192;
const fourFour = { beats: 4, unit: 4 };

describe("positionAt", () => {
  it("finds bar and beat in 4/4", () => {
    expect(positionAt(0, { ppq: PPQ, meter: fourFour })).toMatchObject({ bar: 0, beat: 0, isDownbeat: true, countingIn: false });
    expect(positionAt(PPQ * 5, { ppq: PPQ, meter: fourFour })).toMatchObject({ bar: 1, beat: 1, isDownbeat: false });
  });

  it("handles eighth-note meters", () => {
    const sixEight = { beats: 6, unit: 8 };
    expect(ticksPerBeat(PPQ, sixEight)).toBe(96);
    expect(ticksPerBar(PPQ, sixEight)).toBe(576);
    expect(positionAt(96 * 7, { ppq: PPQ, meter: sixEight })).toMatchObject({ bar: 1, beat: 1 });
  });

  it("numbers subdivision steps within the bar", () => {
    const sixteenth = PPQ / 4;
    expect(positionAt(sixteenth * 13, { ppq: PPQ, meter: fourFour, stepTicks: sixteenth })).toMatchObject({ bar: 0, beat: 3, step: 13 });
    expect(positionAt(sixteenth * 17, { ppq: PPQ, meter: fourFour, stepTicks: sixteenth })).toMatchObject({ bar: 1, step: 1 });
  });

  it("reports the count-in as negative bars", () => {
    const options = { ppq: PPQ, meter: fourFour, countInBars: 1 };
    expect(positionAt(0, options)).toMatchObject({ bar: -1, beat: 0, countingIn: true });
    expect(positionAt(PPQ * 3, options)).toMatchObject({ bar: -1, beat: 3, countingIn: true });
    expect(positionAt(PPQ * 4, options)).toMatchObject({ bar: 0, beat: 0, countingIn: false, isDownbeat: true });
  });

  it("tolerates floating-point ticks from the audio clock", () => {
    expect(positionAt(PPQ * 4 - 0.0001, { ppq: PPQ, meter: fourFour })).toMatchObject({ bar: 1, beat: 0, isDownbeat: true });
  });
});
