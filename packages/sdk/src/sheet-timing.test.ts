import { describe, expect, it } from "vitest";
import {
  hasSwing,
  noteSeconds,
  stepAt,
  stepRange,
  timeSteps,
  type Step,
} from "./sheet-timing";

const note = (midi: number, length = 0.25) => ({ midi, length, part: 0 });
/** Quarter notes in 4/4, `bars` bars, at `bpm`. */
function quarters(bars: number, bpm = 120): Step[] {
  const steps: Step[] = [];
  for (let i = 0; i < bars * 4; i++)
    steps.push({
      at: i * 0.25,
      bpm,
      measure: Math.floor(i / 4),
      notes: [note(60 + i)],
    });
  return steps;
}
const fourFour = () => 1;

describe("sheet timing", () => {
  it("turns whole-note positions into seconds at each step's tempo", () => {
    const steps = quarters(1, 120);
    steps[2]!.bpm = 60; // the third beat and on at half speed
    const times = timeSteps(steps).map((s) => s.time);
    expect(times).toEqual([0, 0.5, 1, 2]);
  });

  it("finds a bar range and its length, the last bar kept whole", () => {
    const steps = timeSteps(quarters(4));
    const range = stepRange(steps, 1, 2, fourFour)!;
    expect(range.first).toBe(4);
    expect(range.end).toBe(12);
    expect(range.startTime).toBe(2);
    expect(range.endTime).toBe(6);
    // To the end of the piece: the last bar's last beat still counts.
    expect(stepRange(steps, 3, 3, fourFour)!.endTime).toBe(8);
    expect(stepRange(steps, 9, 9, fourFour)).toBeNull();
  });

  it("ends a range where a repeat jumps back after its last bar", () => {
    // Bars 0, 1, 0, 1, 2 (a repeat of the first two bars), in half notes.
    const order = [0, 1, 0, 1, 2];
    const steps = timeSteps(
      order.flatMap((measure, pass) =>
        [0, 0.5].map((offset) => ({
          at: pass + offset,
          bpm: 120,
          measure,
          notes: [note(60, 0.5)],
        })),
      ),
    );
    const range = stepRange(steps, 0, 1, fourFour)!;
    expect(range.first).toBe(0);
    expect(range.end).toBe(4);
    expect(range.endTime).toBe(4);
  });

  it("finds the step playing at a time", () => {
    const steps = timeSteps(quarters(2));
    expect(stepAt(steps, 0)).toBe(0);
    expect(stepAt(steps, 0.74)).toBe(1);
    expect(stepAt(steps, 1.5, 1)).toBe(3);
    expect(stepAt(steps, 0.2, 5)).toBe(0);
    expect(stepAt(steps, 99)).toBe(7);
  });
});

describe("swung eighths", () => {
  const eighth = 0.125;
  /** Two bars of 4/4 in eighths at 120 (a beat is 0.5 s), on a grid starting at 0. */
  function eighths(bars = 2): Step[] {
    const steps: Step[] = [];
    for (let i = 0; i < bars * 8; i++)
      steps.push({
        at: i * eighth,
        bpm: 120,
        measure: Math.floor(i / 8),
        notes: [{ midi: 60 + i, length: eighth, part: 0 }],
        grid: 0,
      });
    return steps;
  }

  it("leaves a score without the swing element byte-identical", () => {
    const steps = eighths();
    const plain = timeSteps(steps);
    expect(plain.map((s) => s.time)).toEqual(
      steps.map((s) => s.at * 2), // 240 / 120 seconds a whole note
    );
    expect(plain.every((s) => s.warp === undefined)).toBe(true);
    // The same steps without a grid (other meters) are untouched even when swing is asked for.
    const gridless = steps.map(({ grid: _grid, ...rest }) => rest);
    expect(timeSteps(gridless, true)).toEqual(timeSteps(gridless));
    expect(JSON.stringify(timeSteps(steps))).toBe(
      JSON.stringify(timeSteps(steps, false)),
    );
  });

  it("puts the off-beat eighth at two thirds of the beat and keeps beats where they are", () => {
    const timed = timeSteps(eighths(), true);
    expect(timed[0]!.time).toBeCloseTo(0, 9);
    expect(timed[1]!.time).toBeCloseTo((2 / 3) * 0.5, 9);
    expect(timed[2]!.time).toBeCloseTo(0.5, 9);
    expect(timed[3]!.time).toBeCloseTo(0.5 + (2 / 3) * 0.5, 9);
    expect(timed[8]!.time).toBeCloseTo(2, 9); // the second bar line
  });

  it("swings note lengths: the long eighth is two thirds of a beat, the short one a third", () => {
    const timed = timeSteps(eighths(), true);
    expect(noteSeconds(timed[0]!, timed[0]!.notes[0]!)).toBeCloseTo(1 / 3, 9);
    expect(noteSeconds(timed[1]!, timed[1]!.notes[0]!)).toBeCloseTo(1 / 6, 9);
  });

  it("does not warp a beat of true triplets, but swings the beats around it", () => {
    const third = 0.25 / 3;
    const steps: Step[] = [
      ...[0, 1, 2].map((k) => ({
        at: k * third,
        bpm: 120,
        measure: 0,
        notes: [{ midi: 60 + k, length: third, part: 0 }],
        grid: 0,
      })),
      ...[0, 1].map((k) => ({
        at: 0.25 + k * eighth,
        bpm: 120,
        measure: 0,
        notes: [{ midi: 70 + k, length: eighth, part: 0 }],
        grid: 0,
      })),
    ];
    const timed = timeSteps(steps, true);
    expect(timed[1]!.time).toBeCloseTo(0.5 / 3, 9);
    expect(timed[2]!.time).toBeCloseTo(1 / 3, 9);
    expect(noteSeconds(timed[2]!, timed[2]!.notes[0]!)).toBeCloseTo(0.5 / 3, 9);
    expect(timed[3]!.time).toBeCloseTo(0.5, 9);
    expect(timed[4]!.time).toBeCloseTo(0.5 + 1 / 3, 9); // swung
  });

  it("a note ending on a triplet position keeps its beat straight", () => {
    const steps: Step[] = [
      {
        at: 0,
        bpm: 120,
        measure: 0,
        notes: [{ midi: 60, length: 0.25 / 3, part: 0 }],
        grid: 0,
      },
      {
        at: 0.125,
        bpm: 120,
        measure: 0,
        notes: [{ midi: 62, length: 0.125, part: 0 }],
        grid: 0,
      },
    ];
    const timed = timeSteps(steps, true);
    expect(timed[1]!.time).toBeCloseTo(0.25, 9);
  });

  it("anchors the grid on the bar line of a pickup bar", () => {
    // An eighth pickup (grid 1/8 behind its start): the pickup note is an off-beat eighth, played short.
    const steps: Step[] = [
      {
        at: 0,
        bpm: 120,
        measure: 0,
        notes: [{ midi: 60, length: eighth, part: 0 }],
        grid: -0.125,
      },
      {
        at: eighth,
        bpm: 120,
        measure: 1,
        notes: [{ midi: 62, length: 0.25, part: 0 }],
        grid: eighth,
      },
    ];
    const timed = timeSteps(steps, true);
    expect(noteSeconds(timed[0]!, timed[0]!.notes[0]!)).toBeCloseTo(1 / 6, 9);
    expect(timed[1]!.time).toBeCloseTo(1 / 6, 9);
  });

  it("keeps the cursor, range and loop length in step with the sound", () => {
    const timed = timeSteps(eighths(2), true);
    // 1.0 s is the third beat: the on-beat eighth. 0.4 s is inside the swung long eighth's second note.
    expect(stepAt(timed, 0.32)).toBe(0);
    expect(stepAt(timed, 0.34)).toBe(1);
    expect(stepAt(timed, 1.0)).toBe(4);
    const range = stepRange(timed, 1, 1, () => 1)!;
    expect(range.startTime).toBeCloseTo(2, 9);
    expect(range.endTime).toBeCloseTo(4, 9); // the last bar keeps its full length
    expect(stepRange(timed, 0, 0, () => 1)!.endTime).toBeCloseTo(2, 9);
  });

  it("reads the standard swing direction from the MusicXML", () => {
    const swing = (inner: string) => `<sound><swing>${inner}</swing></sound>`;
    expect(
      hasSwing(
        swing(
          "<first>2</first><second>1</second><swing-type>eighth</swing-type>",
        ),
      ),
    ).toBe(true);
    expect(hasSwing(swing("<first>2</first><second>1</second>"))).toBe(true);
    expect(hasSwing(swing("<straight/>"))).toBe(false);
    expect(
      hasSwing(
        swing(
          "<first>3</first><second>1</second><swing-type>eighth</swing-type>",
        ),
      ),
    ).toBe(false);
    expect(
      hasSwing("<score-partwise><words>Swing</words></score-partwise>"),
    ).toBe(false);
  });
});
