import { describe, expect, it } from "vitest";
import {
  meterAt,
  meterSpans,
  normalizeTempoMap,
  passEdges,
  passTempo,
  positionAt,
  readMeter,
  resolveRange,
  tempoAt,
  tickOfBar,
  ticksPerBar,
  ticksPerBeat,
  writtenTempo,
} from "./position";

const PPQ = 192;
const fourFour = { beats: 4, unit: 4 };

describe("positionAt", () => {
  it("finds bar and beat in 4/4", () => {
    expect(positionAt(0, { ppq: PPQ, meter: fourFour })).toMatchObject({
      bar: 0,
      beat: 0,
      isDownbeat: true,
      countingIn: false,
    });
    expect(positionAt(PPQ * 5, { ppq: PPQ, meter: fourFour })).toMatchObject({
      bar: 1,
      beat: 1,
      isDownbeat: false,
    });
  });

  it("handles eighth-note meters", () => {
    const sixEight = { beats: 6, unit: 8 };
    expect(ticksPerBeat(PPQ, sixEight)).toBe(96);
    expect(ticksPerBar(PPQ, sixEight)).toBe(576);
    expect(positionAt(96 * 7, { ppq: PPQ, meter: sixEight })).toMatchObject({
      bar: 1,
      beat: 1,
    });
  });

  it("numbers subdivision steps within the bar", () => {
    const sixteenth = PPQ / 4;
    expect(
      positionAt(sixteenth * 13, {
        ppq: PPQ,
        meter: fourFour,
        stepTicks: sixteenth,
      }),
    ).toMatchObject({ bar: 0, beat: 3, step: 13 });
    expect(
      positionAt(sixteenth * 17, {
        ppq: PPQ,
        meter: fourFour,
        stepTicks: sixteenth,
      }),
    ).toMatchObject({ bar: 1, step: 1 });
  });

  it("reports the count-in as negative bars", () => {
    const options = { ppq: PPQ, meter: fourFour, countInBars: 1 };
    expect(positionAt(0, options)).toMatchObject({
      bar: -1,
      beat: 0,
      countingIn: true,
    });
    expect(positionAt(PPQ * 3, options)).toMatchObject({
      bar: -1,
      beat: 3,
      countingIn: true,
    });
    expect(positionAt(PPQ * 4, options)).toMatchObject({
      bar: 0,
      beat: 0,
      countingIn: false,
      isDownbeat: true,
    });
  });

  it("tolerates floating-point ticks from the audio clock", () => {
    expect(
      positionAt(PPQ * 4 - 0.0001, { ppq: PPQ, meter: fourFour }),
    ).toMatchObject({ bar: 1, beat: 0, isDownbeat: true });
  });
});

describe("ranges and loops", () => {
  const bar = PPQ * 4;

  it("resolves bars, beats and repeats into ticks", () => {
    expect(
      resolveRange({ from: 4, bars: 2, repeat: 3 }, PPQ, fourFour),
    ).toEqual({ start: 4 * bar, length: 2 * bar, repeat: 3 });
    expect(
      resolveRange({ from: { bar: 2, beat: 2 }, beats: 6 }, PPQ, fourFour),
    ).toEqual({ start: 2 * bar + 2 * PPQ, length: 6 * PPQ, repeat: Infinity });
    expect(resolveRange({ from: 3 }, PPQ, fourFour)).toEqual({
      start: 3 * bar,
      length: null,
      repeat: Infinity,
    });
    expect(resolveRange({}, PPQ, { beats: 6, unit: 8 })).toEqual({
      start: 0,
      length: null,
      repeat: Infinity,
    });
  });

  it("explains bad ranges", () => {
    expect(() => resolveRange({ from: -1 }, PPQ, fourFour)).toThrow(
      /from must be a bar number/,
    );
    expect(() =>
      resolveRange({ from: { bar: 1, beat: 4 } }, PPQ, fourFour),
    ).toThrow(/from.beat must be 0 to 3/);
    expect(() => resolveRange({ bars: 0 }, PPQ, fourFour)).toThrow(
      /at least 1/,
    );
    expect(() => resolveRange({ bars: 2, repeat: 0 }, PPQ, fourFour)).toThrow(
      /repeat must be at least 1/,
    );
    expect(() => resolveRange({ repeat: 2 }, PPQ, fourFour)).toThrow(
      /needs a length/,
    );
  });

  it("maps the running clock onto the range, pass by pass, after the count-in", () => {
    const range = resolveRange({ from: 4, bars: 2, repeat: 2 }, PPQ, fourFour);
    const at = (ticks: number) =>
      positionAt(ticks, { ppq: PPQ, meter: fourFour, countInBars: 1, range });
    expect(at(0)).toMatchObject({
      bar: -1,
      countingIn: true,
      pass: 0,
      done: false,
    });
    expect(at(bar)).toMatchObject({
      bar: 4,
      beat: 0,
      pass: 0,
      passStart: true,
      isDownbeat: true,
    });
    expect(at(bar + 5 * PPQ)).toMatchObject({
      bar: 5,
      beat: 1,
      pass: 0,
      passStart: false,
    });
    expect(at(3 * bar)).toMatchObject({
      bar: 4,
      beat: 0,
      pass: 1,
      passStart: true,
      done: false,
    });
    expect(at(4 * bar + 3 * PPQ)).toMatchObject({ bar: 5, beat: 3, pass: 1 });
    expect(at(5 * bar)).toMatchObject({ pass: 2, done: true });
  });

  it("handles ranges that start mid-bar, and playing on from a bar", () => {
    const midBar = resolveRange(
      { from: { bar: 1, beat: 2 }, beats: 4 },
      PPQ,
      fourFour,
    );
    expect(
      positionAt(0, { ppq: PPQ, meter: fourFour, range: midBar }),
    ).toMatchObject({ bar: 1, beat: 2, passStart: true, isDownbeat: false });
    expect(
      positionAt(2 * PPQ, { ppq: PPQ, meter: fourFour, range: midBar }),
    ).toMatchObject({ bar: 2, beat: 0, isDownbeat: true, passStart: false });
    expect(
      positionAt(4 * PPQ, { ppq: PPQ, meter: fourFour, range: midBar }),
    ).toMatchObject({ bar: 1, beat: 2, pass: 1, passStart: true });
    const playOn = resolveRange({ from: 8 }, PPQ, fourFour);
    expect(
      positionAt(10 * bar, { ppq: PPQ, meter: fourFour, range: playOn }),
    ).toMatchObject({ bar: 18, pass: 0, done: false });
  });

  it("plans the tempo for each pass", () => {
    const ramp = { step: 4, to: 100 };
    expect([0, 1, 2, 5, 9].map((pass) => passTempo(pass, ramp, 88))).toEqual([
      88, 92, 96, 100, 100,
    ]);
    expect(
      [0, 1, 3].map((pass) =>
        passTempo(pass, { start: 120, step: -10, to: 100 }, 80),
      ),
    ).toEqual([120, 110, 100]);
    expect(
      [0, 1, 2, 7].map((pass) => passTempo(pass, { passes: [60, 70, 80] }, 90)),
    ).toEqual([60, 70, 80, 80]);
    expect(passTempo(3, undefined, 90)).toBe(90);
    expect(passTempo(3, { step: 5 }, 90)).toBe(105);
  });
});

describe("tempo maps", () => {
  const map = normalizeTempoMap([
    { bar: 8, bpm: 120 },
    { bar: 0, bpm: 90 },
    { bar: 8, beat: 2, bpm: 60 },
  ]);

  it("sorts and checks marks", () => {
    expect(map).toEqual([
      { bar: 0, beat: 0, bpm: 90 },
      { bar: 8, beat: 0, bpm: 120 },
      { bar: 8, beat: 2, bpm: 60 },
    ]);
    expect(() => normalizeTempoMap([{ bar: -1, bpm: 90 }])).toThrow(
      /bar number/,
    );
    expect(() => normalizeTempoMap([{ bar: 0, bpm: 900 }])).toThrow(
      /bpm from 20 to 400/,
    );
  });

  it("gives the written tempo at a position", () => {
    expect(
      [
        [0, 0],
        [7, 3],
        [8, 0],
        [8, 1],
        [8, 2],
        [20, 0],
      ].map(([bar, beat]) => tempoAt(map, bar!, beat!, 100)),
    ).toEqual([90, 90, 120, 120, 60, 60]);
    expect(tempoAt(normalizeTempoMap([{ bar: 4, bpm: 70 }]), 2, 0, 100)).toBe(
      100,
    );
  });

  it("lets a range's tempo plan win, ramping from the written tempo", () => {
    expect(writtenTempo({ bar: 8, beat: 0, pass: 2 }, { map, base: 100 })).toBe(
      120,
    );
    expect(
      writtenTempo(
        { bar: 8, beat: 0, pass: 2 },
        { map, base: 100, plan: { step: 5 } },
      ),
    ).toBe(130);
    expect(
      writtenTempo(
        { bar: 3, beat: 0, pass: 1 },
        { base: 100, plan: { passes: [80, 85] } },
      ),
    ).toBe(85);
  });
});

describe("meter changes in the tempo map", () => {
  const threeFour = { beats: 3, unit: 4 };
  const sixEight = { beats: 6, unit: 8 };
  // 4/4 for bars 0–1, 3/4 for bars 2–3, 6/8 from bar 4, with a tempo change riding on bar 2.
  const map = normalizeTempoMap([
    { bar: 4, meter: [6, 8] },
    { bar: 2, bpm: 90, meter: { beats: 3, unit: 4 } },
  ]);
  const spans = meterSpans(map, fourFour, PPQ);

  it("checks meter marks: a bpm or a meter, meters start a bar", () => {
    expect(map).toEqual([
      { bar: 2, beat: 0, bpm: 90, meter: threeFour },
      { bar: 4, beat: 0, meter: sixEight },
    ]);
    expect(() => normalizeTempoMap([{ bar: 1 }])).toThrow(
      /needs a bpm or a meter/,
    );
    expect(() =>
      normalizeTempoMap([{ bar: 1, beat: 2, meter: [3, 4] }]),
    ).toThrow(/meter changes start a bar/);
    expect(() => normalizeTempoMap([{ bar: 1, meter: [3, 5] }])).toThrow(
      /unit must be 1, 2, 4, 8 or 16/,
    );
    expect(readMeter([7, 8])).toEqual({ beats: 7, unit: 8 });
    // A meter-only mark leaves the tempo alone.
    expect(tempoAt(map, 5, 0, 100)).toBe(90);
  });

  it("works out where each meter starts, in ticks", () => {
    expect(spans).toEqual([
      { bar: 0, tick: 0, meter: fourFour },
      { bar: 2, tick: 2 * 4 * PPQ, meter: threeFour },
      { bar: 4, tick: 2 * 4 * PPQ + 2 * 3 * PPQ, meter: sixEight },
    ]);
    expect([0, 1, 2, 3, 4, 9].map((bar) => meterAt(spans, bar))).toEqual([
      fourFour,
      fourFour,
      threeFour,
      threeFour,
      sixEight,
      sixEight,
    ]);
    expect(tickOfBar(spans, 5, PPQ)).toBe(14 * PPQ + 3 * PPQ);
    // A bar-0 mark replaces the base meter; a mark repeating the meter in force adds nothing.
    expect(
      meterSpans(
        normalizeTempoMap([
          { bar: 0, meter: [3, 4] },
          { bar: 2, meter: [3, 4] },
        ]),
        fourFour,
        PPQ,
      ),
    ).toEqual([{ bar: 0, tick: 0, meter: threeFour }]);
  });

  it("counts each bar and beat in its own meter, and says which beats are on the beat", () => {
    const at = (ticks: number, stepTicks?: number) =>
      positionAt(ticks, { ppq: PPQ, meter: fourFour, spans, stepTicks });
    expect(at(8 * PPQ)).toMatchObject({
      bar: 2,
      beat: 0,
      isDownbeat: true,
      meter: threeFour,
      onBeat: true,
    });
    expect(at(11 * PPQ)).toMatchObject({ bar: 3, beat: 0, isDownbeat: true });
    expect(at(14 * PPQ)).toMatchObject({
      bar: 4,
      beat: 0,
      isDownbeat: true,
      meter: sixEight,
    });
    expect(at(14 * PPQ + PPQ / 2)).toMatchObject({
      bar: 4,
      beat: 1,
      onBeat: true,
    }); // eighth-note beats
    expect(at(17 * PPQ)).toMatchObject({ bar: 5, beat: 0, isDownbeat: true });
    expect(at(PPQ / 2)).toMatchObject({ bar: 0, beat: 0, onBeat: false }); // an off-beat eighth in 4/4
    // A count-in is in the first bar's meter.
    expect(
      positionAt(0, { ppq: PPQ, meter: fourFour, spans, countInBars: 1 }),
    ).toMatchObject({ bar: -1, countingIn: true });
    expect(
      positionAt(4 * PPQ, { ppq: PPQ, meter: fourFour, spans, countInBars: 1 }),
    ).toMatchObject({ bar: 0, countingIn: false });
  });

  it("measures ranges across meter changes", () => {
    const range = resolveRange({ from: 1, bars: 3 }, PPQ, fourFour, spans);
    expect(range).toEqual({
      start: 4 * PPQ,
      length: 4 * PPQ + 3 * PPQ + 3 * PPQ,
      repeat: Infinity,
    });
    expect(
      resolveRange(
        { from: { bar: 2, beat: 2 }, beats: 1 },
        PPQ,
        fourFour,
        spans,
      ).start,
    ).toBe(10 * PPQ);
    expect(() =>
      resolveRange({ from: { bar: 2, beat: 3 } }, PPQ, fourFour, spans),
    ).toThrow(/from.beat must be 0 to 2/);
    const looped = (ticks: number) =>
      positionAt(ticks, { ppq: PPQ, meter: fourFour, spans, range });
    expect(looped(4 * PPQ)).toMatchObject({ bar: 2, meter: threeFour });
    expect(looped(10 * PPQ)).toMatchObject({
      bar: 1,
      pass: 1,
      passStart: true,
      meter: fourFour,
    });
  });
});

describe("seeded random", () => {
  it("repeats exactly for the same seed and differs for another", async () => {
    const { random } = await import("../theory/random");
    const a = random.seeded("week-3");
    const b = random.seeded("week-3");
    const run = (r: typeof a) => [
      r.int(1, 100),
      r.pick(["a", "b", "c", "d"]),
      r.shuffle([1, 2, 3, 4, 5]).join(""),
      r.chance(0.5),
    ];
    expect(run(a)).toEqual(run(b));
    expect(run(random.seeded("week-4"))).not.toEqual(
      run(random.seeded("week-3")),
    );
    expect(random.seeded(42).next()).toBe(random.seeded(42).next());
    const r = random.seeded(7);
    for (let i = 0; i < 200; i++) {
      const n = r.int(3, 5);
      expect(n >= 3 && n <= 5).toBe(true);
    }
  });
});

describe("passEdges", () => {
  const four = () => fourFour;
  it("finds where a loop starts and ends, inside a bar too", () => {
    expect(passEdges({ from: 2, bars: 2 }, four)).toEqual({
      from: { bar: 2, beat: 0 },
      to: { bar: 4, beat: 0 },
    });
    expect(passEdges({ from: { bar: 1, beat: 2 }, beats: 4 }, four)).toEqual({
      from: { bar: 1, beat: 2 },
      to: { bar: 2, beat: 2 },
    });
    expect(passEdges({ from: 3 }, four)).toBeNull();
    expect(passEdges(null, four)).toBeNull();
  });
  it("follows the meters it goes through", () => {
    const mixed = (bar: number) =>
      bar === 1 ? { beats: 3, unit: 4 } : fourFour;
    expect(passEdges({ from: 0, beats: 8 }, mixed)!.to).toEqual({
      bar: 2,
      beat: 1,
    });
  });
});
