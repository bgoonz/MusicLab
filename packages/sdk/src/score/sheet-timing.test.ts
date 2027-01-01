import { describe, expect, it } from "vitest";
import {
  noteSeconds,
  performed,
  stepAt,
  stepRange,
  swingOf,
  clicksIn,
  countInBeats,
  startsBar,
  timeInBar,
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

  it("plays a whole score with every repeat, the last section's too", () => {
    // |: 0 :|: 1 2 :| in whole notes.
    const steps = timeSteps(
      [0, 0, 1, 2, 1, 2].map((measure, at) => ({
        at,
        bpm: 120,
        measure,
        notes: [note(60, 1)],
        place: 0,
      })),
    );
    expect(stepRange(steps, 0, 2, fourFour)).toMatchObject({
      first: 0,
      end: 6,
      endTime: 12,
    });
    // Bars chosen out of it are played once.
    expect(stepRange(steps, 1, 2, fourFour)).toMatchObject({
      first: 2,
      end: 4,
    });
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

describe("the click in a bar", () => {
  const at = (beats: number, meter: number, pickup = false) =>
    clicksIn(beats, { meter, pickup }).map(
      ({ at, accent }) => `${at}${accent ? "!" : ""}`,
    );
  it("clicks every beat of a full bar, the first one accented", () => {
    expect(at(4, 4)).toEqual(["0!", "1", "2", "3"]);
    expect(at(6, 6)).toEqual(["0!", "1", "2", "3", "4", "5"]);
  });
  it("clicks only a pickup's own beats, with no accent, counted back from the bar line", () => {
    expect(at(1, 3, true)).toEqual(["0"]);
    expect(at(1.5, 4, true)).toEqual(["0.5"]);
    expect(at(0.5, 4, true)).toEqual([]);
    expect(at(2, 4, true)).toEqual(["0", "1"]);
  });
  it("ends a short last bar where the music ends", () => {
    expect(at(3, 4)).toEqual(["0!", "1", "2"]);
  });
});

describe("the click's time in a bar", () => {
  const clicks = (steps: Step[], first = 0) => {
    const timed = timeSteps(steps);
    return [0, 1, 2, 3].map((beat) =>
      timeInBar(timed, first, timed[first]!.at + beat / 4),
    );
  };
  it("is on each beat's note where the tempo changes inside the bar", () => {
    const steps = quarters(2).map((step, i) => ({
      ...step,
      bpm: i === 2 ? 60 : i === 3 ? 40 : 120,
    }));
    const times = timeSteps(steps).map((step) => step.time);
    expect(clicks(steps)).toEqual(times.slice(0, 4));
    // The bar after it starts where the slow beats end, back at the first tempo.
    expect(clicks(steps, 4)).toEqual(times.slice(4));
  });
  it("carries on at the last note's tempo under a held note", () => {
    // Half notes: the second at 60, so beat 4 is a whole second after beat 3.
    const steps = [0, 0.5].map((at, i) => ({
      at,
      bpm: i ? 60 : 120,
      measure: 0,
      notes: [note(60, 0.5)],
    }));
    expect(clicks(steps)).toEqual([0, 0.5, 1, 2]);
  });
});

describe("the count-in", () => {
  it("is whole bars before a whole bar", () => {
    expect(countInBeats(1, { meter: 4, pickup: 0 })).toBe(4);
    expect(countInBeats(2, { meter: 3, pickup: 0 })).toBe(6);
    expect(countInBeats(1, { meter: 1, pickup: 0 })).toBe(1);
    expect(countInBeats(0, { meter: 4, pickup: 0 })).toBe(0);
    expect(countInBeats(0, { meter: 4, pickup: 1 })).toBe(0);
  });
  it("stops where a pickup begins, so the pickup ends the counted bar", () => {
    expect(countInBeats(1, { meter: 4, pickup: 1 })).toBe(3); // 1 2 3, the pickup on 4
    expect(countInBeats(1, { meter: 3, pickup: 1 })).toBe(2); // 1 2, the pickup on 3
    expect(countInBeats(1, { meter: 6, pickup: 1 })).toBe(5); // eighths: 1 to 5, the pickup on 6
    expect(countInBeats(1, { meter: 6, pickup: 3 })).toBe(3); // the second half of a 6/8 bar
    expect(countInBeats(1, { meter: 4, pickup: 0.5 })).toBe(3.5); // on the "and" of 4
    expect(countInBeats(2, { meter: 4, pickup: 1 })).toBe(7);
  });
  it("counts a bar more when a long pickup leaves less than two beats", () => {
    expect(countInBeats(1, { meter: 4, pickup: 3 })).toBe(5); // 1 2 3 4 1, the pickup on 2
    expect(countInBeats(1, { meter: 3, pickup: 2 })).toBe(4);
    expect(countInBeats(1, { meter: 2, pickup: 1 })).toBe(3);
    expect(countInBeats(2, { meter: 4, pickup: 3 })).toBe(5);
  });
});

describe("a bar repeated on its own", () => {
  // Bars 0, 1, 1, 2 (a repeat around bar 1 alone), two half notes a bar.
  const steps = timeSteps(
    [0, 1, 1, 2].flatMap((measure, i) =>
      [0, 0.5].map((place) => ({
        at: i + place,
        place,
        bpm: 120,
        measure,
        notes: [note(60, 0.5)],
      })),
    ),
  );
  it("starts a bar again the second time round", () => {
    expect(steps.map((_, i) => startsBar(steps, i))).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      false,
    ]);
    // A whole note in the repeated bar: one step each time, both at its bar line.
    const held = timeSteps(
      [0, 1].map((at) => ({ at, place: 0, bpm: 120, measure: 0, notes: [] })),
    );
    expect(startsBar(held, 1)).toBe(true);
  });
  it("is played once by a range that ends with it", () => {
    expect(stepRange(steps, 1, 1, fourFour)).toMatchObject({
      first: 2,
      end: 4,
      startTime: 2,
      endTime: 4,
    });
    expect(stepRange(steps, 0, 1, fourFour)!.end).toBe(4);
    // A range that goes on past it still takes the repeat.
    expect(stepRange(steps, 0, 2, fourFour)!.end).toBe(8);
    // And one that starts in it plays both passes on the way.
    expect(stepRange(steps, 1, 2, fourFour)).toMatchObject({
      first: 2,
      end: 8,
    });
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
    expect(timeSteps(gridless, "eighth")).toEqual(timeSteps(gridless));
    expect(timeSteps(gridless, "16th")).toEqual(timeSteps(gridless));
    expect(JSON.stringify(timeSteps(steps))).toBe(
      JSON.stringify(timeSteps(steps, null)),
    );
  });

  it("puts the off-beat eighth at two thirds of the beat and keeps beats where they are", () => {
    const timed = timeSteps(eighths(), "eighth");
    expect(timed[0]!.time).toBeCloseTo(0, 9);
    expect(timed[1]!.time).toBeCloseTo((2 / 3) * 0.5, 9);
    expect(timed[2]!.time).toBeCloseTo(0.5, 9);
    expect(timed[3]!.time).toBeCloseTo(0.5 + (2 / 3) * 0.5, 9);
    expect(timed[8]!.time).toBeCloseTo(2, 9); // the second bar line
  });

  it("swings note lengths: the long eighth is two thirds of a beat, the short one a third", () => {
    const timed = timeSteps(eighths(), "eighth");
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
    const timed = timeSteps(steps, "eighth");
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
    const timed = timeSteps(steps, "eighth");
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
    const timed = timeSteps(steps, "eighth");
    expect(noteSeconds(timed[0]!, timed[0]!.notes[0]!)).toBeCloseTo(1 / 6, 9);
    expect(timed[1]!.time).toBeCloseTo(1 / 6, 9);
  });

  it("keeps the cursor, range and loop length in step with the sound", () => {
    const timed = timeSteps(eighths(2), "eighth");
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
    const type = (name: string, first = 2) =>
      swing(
        `<first>${first}</first><second>1</second><swing-type>${name}</swing-type>`,
      );
    expect(swingOf(type("eighth"))).toBe("eighth");
    expect(swingOf(type("16th"))).toBe("16th");
    expect(swingOf(swing("<first>2</first><second>1</second>"))).toBe("eighth");
    expect(swingOf(swing("<straight/>"))).toBeNull();
    expect(swingOf(type("eighth", 3))).toBeNull();
    expect(swingOf(type("16th", 3))).toBeNull();
    expect(
      swingOf("<score-partwise><words>Swing</words></score-partwise>"),
    ).toBeNull();
  });
});

describe("swung sixteenths", () => {
  const sixteenth = 1 / 16;
  /** Notes of the given lengths (in sixteenths) one after another at 120 (a beat is 0.5 s), in 4/4. */
  function line(lengths: number[], grid = 0): Step[] {
    let at = 0;
    return lengths.map((length, i) => {
      const step = {
        at: at * sixteenth,
        bpm: 120,
        measure: Math.floor(at / 16),
        notes: [{ midi: 60 + i, length: length * sixteenth, part: 0 }],
        grid,
      };
      at += length;
      return step;
    });
  }
  const times = (steps: Step[]) => timeSteps(steps, "16th").map((s) => s.time);

  it("puts the second of each pair at two thirds of the pair, and keeps eighths and beats", () => {
    const at = times(line([1, 1, 1, 1, 2, 2, 4]));
    [0, 1 / 6, 1 / 4, 5 / 12, 1 / 2, 3 / 4, 1].forEach((time, i) =>
      expect(at[i]).toBeCloseTo(time, 9),
    );
    const timed = timeSteps(line([1, 1]), "16th");
    expect(noteSeconds(timed[0]!, timed[0]!.notes[0]!)).toBeCloseTo(1 / 6, 9);
    expect(noteSeconds(timed[1]!, timed[1]!.notes[0]!)).toBeCloseTo(1 / 12, 9);
  });

  it("plays a dotted eighth and a sixteenth, and a note tied over the beat, to the swung place", () => {
    const timed = timeSteps(line([3, 3, 2, 8]), "16th");
    expect(timed[1]!.time).toBeCloseTo(1 / 4 + 1 / 6, 9);
    // Tied from the last sixteenth of the first beat to the middle of the second.
    expect(noteSeconds(timed[1]!, timed[1]!.notes[0]!)).toBeCloseTo(1 / 3, 9);
    expect(timed[2]!.time).toBeCloseTo(3 / 4, 9);
  });

  it("leaves true triplets even, eighths and sixteenths alike, and swings what follows", () => {
    const at = times(line([4 / 3, 4 / 3, 4 / 3, 2 / 3, 2 / 3, 2 / 3, 1, 1]));
    [0, 1 / 6, 1 / 3, 1 / 2, 7 / 12, 2 / 3, 3 / 4, 3 / 4 + 1 / 6].forEach(
      (time, i) => expect(at[i]).toBeCloseTo(time, 9),
    );
  });

  it("plays a one-sixteenth pickup short, on the grid of the bar after it", () => {
    const timed = timeSteps(line([1, 4], -3 * sixteenth), "16th");
    expect(timed[1]!.time).toBeCloseTo(1 / 12, 9);
  });

  it("loops as long as the same bars played straight, tempo change included", () => {
    const steps = line(Array(32).fill(1));
    for (const step of steps.slice(16)) step.bpm = 60;
    const straight = timeSteps(steps);
    const swung = timeSteps(steps, "16th");
    for (const [from, to, length] of [
      [0, 0, 2],
      [1, 1, 4],
      [0, 1, 6],
    ] as const)
      for (const timed of [straight, swung]) {
        const range = stepRange(timed, from, to, () => 1)!;
        expect(range.endTime - range.startTime).toBeCloseTo(length, 9);
      }
    // Every eighth is where it was; every other sixteenth is late.
    swung.forEach((step, i) =>
      i % 2
        ? expect(step.time).toBeGreaterThan(straight[i]!.time + 0.04)
        : expect(step.time).toBeCloseTo(straight[i]!.time, 9),
    );
  });
});

// Bryan, 31 December 2026, of a piano's page: "the problem was the length of the notes". Played as it was, not as printed.
describe("performed", () => {
  const note = (midi: number, length = 0.25) => ({ midi, length, part: 0 });
  const steps = [0, 0.25, 0.5, 0.75].map((at, i) => ({
    at,
    bpm: 120,
    measure: 0,
    notes: i === 1 ? [note(64), note(48)] : [note(60 + i)],
  }));
  const performance = {
    // The second beat is held back, and the last two hurry.
    times: [
      [0, 1],
      [0.25, 1.5],
      [0.5, 2.5],
      [1, 3.3],
    ] as [number, number][],
    notes: [
      { at: 0.25, midi: 64, time: 1.56, seconds: 1.9, loudness: 0.3 },
      { at: 0.25, midi: 48, time: 1.44, seconds: 0.2 },
    ],
  };
  const played = performed(steps, performance);

  it("puts each step at its own second, between the times known", () => {
    expect(played.map((s) => +s.time.toFixed(3))).toEqual([1, 1.5, 2.5, 2.9]);
    expect(played[1]!.bpm).toBeCloseTo(60);
  });
  it("gives each note its own moment, length and loudness, and the first of them room", () => {
    const [high, low] = played[1]!.notes;
    expect(high!.late).toBeCloseTo(0.06);
    expect(low!.late).toBeCloseTo(-0.06);
    expect(played[1]!.early).toBeCloseTo(0.06);
    expect(noteSeconds(played[1]!, high!)).toBe(1.9);
    expect(high!.loudness).toBe(0.3);
  });
  it("plays a note it knows nothing of as written, at the tempo there", () => {
    expect(played[0]!.early).toBe(0);
    expect(noteSeconds(played[0]!, played[0]!.notes[0]!)).toBeCloseTo(0.5);
  });
  it("lets the last notes ring out, and leaves the written steps alone", () => {
    const range = stepRange(played, 0, 0, () => 1)!;
    expect(range.startTime).toBe(1);
    expect(range.endTime).toBeCloseTo(3.3);
    expect(range.rings).toBeCloseTo(3.46);
    expect(steps[1]!.notes[0]).toEqual(note(64));
  });
  it("gives each part its own note at the same place and pitch, and a drum kit its moment", () => {
    const both = performed(
      [
        {
          at: 0,
          bpm: 120,
          measure: 0,
          notes: [
            { midi: 60, length: 0.25, part: 0 },
            { midi: 60, length: 0.25, part: 1 },
            { midi: 65, length: 0.25, part: 2 },
            { midi: 79, length: 0.25, part: 2 },
          ],
        },
      ],
      {
        times: [
          [0, 1],
          [1, 3],
        ],
        notes: [
          { part: 0, at: 0, midi: 60, time: 1.01, seconds: 2 },
          { part: 1, at: 0, midi: 60, time: 1.04, seconds: 0.2 },
          { part: 2, at: 0, time: 0.98 },
        ],
      },
    )[0]!;
    expect(both.notes.map((n) => +n.late!.toFixed(3))).toEqual([
      0.01, 0.04, -0.02, -0.02,
    ]);
    expect(both.notes.map((n) => n.seconds)).toEqual([
      2,
      0.2,
      undefined,
      undefined,
    ]);
  });
});
