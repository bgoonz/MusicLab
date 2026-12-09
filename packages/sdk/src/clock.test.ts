import { describe, expect, it, vi } from "vitest";

// A stand-in transport: the clock's tempo maths needs only a bpm value.
vi.mock("tone", () => {
  const bpm = {
    value: 120,
    cancelScheduledValues: () => {},
    setValueAtTime: () => {},
    getValueAtTime: () => bpm.value,
    rampTo: (v: number) => {
      bpm.value = v;
    },
  };
  // Times are in ticks here, so getTicksAtTime is the identity; scheduleRepeat keeps its callbacks for the test to call.
  const repeats: ((time: number) => void)[] = [];
  const transport = {
    bpm,
    PPQ: 192,
    timeSignature: [4, 4],
    swing: 0,
    swingSubdivision: "8n",
    state: "stopped",
    repeats,
    scheduleRepeat: (cb: (time: number) => void) => repeats.push(cb),
    scheduleOnce: () => 0,
    clear: () => {},
    stop: () => {},
    start: () => {},
    pause: () => {},
    getTicksAtTime: (t: number) => t,
  };
  const ticks: Record<string, number> = { "4n": 192, "8n": 96, "16n": 48 };
  return {
    Time: (n: string) => ({ toTicks: () => ticks[n] ?? 0 }),
    getTransport: () => transport,
    getDraw: () => ({ schedule: () => {}, cancel: () => {} }),
    now: () => 0,
  };
});

const { createClock } = await import("./clock");
const Tone = await import("tone");
const transport = Tone.getTransport() as unknown as {
  repeats: ((time: number) => void)[];
  swing: number;
};

/** When Tone plays a tick with swing on: the off-beat of each pair of subdivisions comes late (Transport.js). */
function swungTime(tick: number, swing: number, subdivision = 96) {
  if (tick % 192 === 0 || tick % (subdivision * 2) === 0) return tick;
  const progress = (tick % (subdivision * 2)) / (subdivision * 2);
  return tick + ((subdivision * 2) / 3) * Math.sin(progress * Math.PI) * swing;
}
const clock = () => createClock({ cancelScheduled: () => {} } as never);

describe("practice speed", () => {
  it("never changes the written tempo, even when the played tempo would pass the limits", () => {
    const c = clock();
    c.bpm = 300;
    c.speed = 2;
    expect(c.bpm).toBeCloseTo(300);
    c.speed = 1;
    expect(c.bpm).toBeCloseTo(300);
    c.bpm = 60;
    c.speed = 0.25;
    expect(c.bpm).toBeCloseTo(60);
    c.speed = 1;
    expect(c.bpm).toBeCloseTo(60);
  });

  it("still keeps the written tempo within 20–400", () => {
    const c = clock();
    c.bpm = 1000;
    expect(c.bpm).toBe(400);
    c.bpm = 5;
    expect(c.bpm).toBe(20);
  });
});

describe("swing", () => {
  it("calls back on every beat of a 6/8 bar with swing on", () => {
    const c = clock();
    c.setMeter(6, 8);
    c.setSwing(1);
    transport.swing = 1;
    const heard: [number, number][] = [];
    transport.repeats.length = 0;
    c.onBeat((info) => heard.push([info.bar, info.beat]));
    const run = transport.repeats.at(-1)!;
    for (let tick = 0; tick < 2 * 6 * 96; tick += 96) run(swungTime(tick, 1));
    expect(heard).toHaveLength(12);
    expect(heard.slice(0, 6).map(([bar]) => bar)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(new Set(heard.map(([bar, beat]) => `${bar}:${beat}`)).size).toBe(12);
  });

  it('gives every("8n") the eighth it was scheduled for, not the swung time\'s', () => {
    const c = clock();
    c.setMeter(4, 4);
    c.setSwing(1);
    transport.swing = 1;
    const ticks: number[] = [];
    transport.repeats.length = 0;
    c.every("8n", (info) => ticks.push(info.tick));
    const run = transport.repeats.at(-1)!;
    for (let tick = 0; tick < 192 * 2; tick += 96) run(swungTime(tick, 1));
    expect(ticks).toEqual([0, 96, 192, 288]);
  });
});
