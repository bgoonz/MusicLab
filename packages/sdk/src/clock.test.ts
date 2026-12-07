import { describe, expect, it, vi } from "vitest";

// A stand-in transport: the clock's tempo maths needs only a bpm value.
vi.mock("tone", () => {
  const bpm = { value: 120, cancelScheduledValues: () => {}, setValueAtTime: () => {}, getValueAtTime: () => bpm.value, rampTo: (v: number) => { bpm.value = v; } };
  const transport = { bpm, PPQ: 192, timeSignature: [4, 4], swing: 0, swingSubdivision: "8n", state: "stopped", scheduleRepeat: () => 1, scheduleOnce: () => 2, clear: () => {}, stop: () => {}, start: () => {}, pause: () => {}, getTicksAtTime: () => 0 };
  return { getTransport: () => transport, getDraw: () => ({ schedule: () => {}, cancel: () => {} }), now: () => 0 };
});

const { createClock } = await import("./clock");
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
