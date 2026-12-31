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
  // Visual updates are kept with the time they were scheduled for.
  const scheduled: [() => void, number][] = [];
  const draw = {
    scheduled,
    schedule: (update: () => void, time: number) =>
      scheduled.push([update, time]),
    cancel: () => {},
  };
  const context = { currentTime: 0, outputLatency: 0, baseLatency: 0 };
  return {
    Time: (n: string) => ({ toTicks: () => ticks[n] ?? 0 }),
    getTransport: () => transport,
    getDraw: () => draw,
    getContext: () => ({ rawContext: context }),
    now: () => 0,
  };
});

const { createClock, browserOutputLatency, reportedOutputLatency } =
  await import("./clock");
const Tone = await import("tone");
const transport = Tone.getTransport() as unknown as {
  repeats: ((time: number) => void)[];
  swing: number;
};
const draw = Tone.getDraw() as unknown as {
  scheduled: [() => void, number][];
};
const context = Tone.getContext().rawContext as unknown as {
  currentTime: number;
  outputLatency: number;
  baseLatency: number;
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

describe("the output's delay (lab.timing)", () => {
  /** The time the first beat's ui() update was scheduled for, with the clock reading `offset`. */
  function uiTime(offset?: () => number) {
    const c = createClock({ cancelScheduled: () => {} } as never, offset);
    c.setMeter(4, 4);
    transport.swing = 0;
    transport.repeats.length = 0;
    draw.scheduled.length = 0;
    c.onBeat(({ ui }) => ui(() => {}));
    transport.repeats.at(-1)!(384);
    return draw.scheduled.at(-1)![1];
  }

  it("runs ui() updates when the sound is heard: time + offset", () => {
    expect(uiTime(() => 0.18)).toBeCloseTo(384.18);
    expect(uiTime(() => 0)).toBe(384);
  });

  it("keeps an error in a ui() update from Tone's drawing loop, and still reports it", () => {
    const late = vi
      .spyOn(globalThis, "queueMicrotask")
      .mockImplementation(() => {});
    const c = createClock({ cancelScheduled: () => {} } as never, () => 0);
    c.onBeat(({ ui }) =>
      ui(() => {
        throw new Error("no such light");
      }),
    );
    transport.repeats.at(-1)!(384);
    expect(() => draw.scheduled.at(-1)![0]()).not.toThrow();
    expect(late.mock.calls.at(-1)![0]).toThrow("no such light");
    late.mockRestore();
  });

  it("never runs a ui() update before its time, whatever the offset says", () => {
    expect(uiTime(() => -0.05)).toBe(384);
    expect(uiTime(() => Number.NaN)).toBe(384);
    expect(
      uiTime(() => {
        throw new Error("no offset");
      }),
    ).toBe(384);
  });

  it("reads taps back by the offset: inputTime() = currentTime - offset", () => {
    context.currentTime = 50;
    const c = createClock({ cancelScheduled: () => {} } as never, () => 0.2);
    expect(c.inputTime()).toBeCloseTo(49.8);
    const early = createClock(
      { cancelScheduled: () => {} } as never,
      () => -0.03,
    );
    expect(early.inputTime()).toBeCloseTo(50.03);
  });

  it("uses the browser's own figure by default, as before", () => {
    context.currentTime = 50;
    context.outputLatency = 0;
    context.baseLatency = 0.01;
    expect(clock().inputTime()).toBeCloseTo(49.99);
    expect(uiTime()).toBeCloseTo(384.01);
    context.outputLatency = 0.04;
    expect(clock().inputTime()).toBeCloseTo(49.96);
    expect(uiTime()).toBeCloseTo(384.04);
    context.outputLatency = 0;
    context.baseLatency = 0;
  });
});

describe("the browser's output latency", () => {
  // Tone's context is a wrapper without outputLatency; the browser's own context is behind it.
  const wrapped = context as unknown as {
    _nativeContext?: { outputLatency?: number };
  };
  const reset = () => {
    delete wrapped._nativeContext;
    context.outputLatency = 0;
    context.baseLatency = 0;
  };

  it("reads outputLatency from the native context behind Tone's wrapper", () => {
    reset();
    context.baseLatency = 0.005;
    wrapped._nativeContext = { outputLatency: 0.016 };
    expect(browserOutputLatency()).toBe(0.016);
    expect(reportedOutputLatency()).toBe(0.016);
    reset();
  });

  it("falls back to the base latency where the native context reports none", () => {
    reset();
    context.baseLatency = 0.005;
    wrapped._nativeContext = { outputLatency: 0 };
    expect(browserOutputLatency()).toBe(0);
    expect(reportedOutputLatency()).toBe(0.005);
    wrapped._nativeContext = {};
    expect(browserOutputLatency()).toBe(0);
    expect(reportedOutputLatency()).toBe(0.005);
    wrapped._nativeContext = { outputLatency: Number.NaN };
    expect(browserOutputLatency()).toBe(0);
    reset();
  });
});

describe("the count-in's click (pass 3 T-2)", () => {
  const counted = async (
    start: Parameters<ReturnType<typeof clock>["start"]>[0],
    set?: object,
  ) => {
    const clicks: object[] = [];
    const c = createClock({
      cancelScheduled: () => {},
      unlock: async () => {},
      click: (_time: number, options: object) => clicks.push(options),
    } as never);
    if (set) c.countInClick = set;
    const before = transport.repeats.length;
    await c.start(start);
    // The count-in's own repeat is the last one scheduled; tick 0 is its first beat.
    transport.repeats.slice(before).at(-1)!(0);
    c.stop();
    return clicks;
  };
  it("is the plain accented click by default", async () => {
    expect(await counted({ countIn: 1 })).toEqual([{ accent: true }]);
  });
  it("uses the tool's click when it is set once", async () => {
    expect(
      await counted({ countIn: 1 }, { sound: "wood", volume: 0.4 }),
    ).toEqual([{ sound: "wood", volume: 0.4, accent: true }]);
  });
  it("or when start() names it", async () => {
    expect(
      await counted(
        { countIn: 1, click: { sound: "claves" } },
        { sound: "wood" },
      ),
    ).toEqual([{ sound: "claves", accent: true }]);
  });
});

describe("jumping to a range while playing (pass 3 T-8)", () => {
  const playing = async () => {
    const events: string[] = [];
    const c = createClock({
      cancelScheduled: () => {},
      unlock: async () => {},
      click: () => {},
    } as never);
    c.on("start", () => events.push("start"));
    c.on("stop", () => events.push("stop"));
    await c.start({ countIn: 1 });
    events.length = 0;
    return { c, events };
  };
  // The count-in's repeat is the only one scheduled with an end (scheduleRepeat's 4th argument).
  const countIns = () => {
    const calls: unknown[][] = [];
    const target = transport as unknown as {
      scheduleRepeat: (...args: unknown[]) => unknown;
    };
    const real = target.scheduleRepeat;
    target.scheduleRepeat = (...args) => {
      calls.push(args);
      return real(...args);
    };
    return {
      calls,
      spy: { mockRestore: () => (target.scheduleRepeat = real) },
    };
  };
  it("restarts from the count-in by default, with stop and start events", async () => {
    const { c, events } = await playing();
    const { calls, spy } = countIns();
    c.setRange({ from: 4, bars: 2 });
    await Promise.resolve();
    await Promise.resolve();
    spy.mockRestore();
    expect(events).toEqual(["stop", "start"]);
    expect(calls.some((args) => args.length >= 4)).toBe(true);
    c.stop();
  });
  it("with { countIn: 0 } jumps at once: no count-in, no stop or start", async () => {
    const { c, events } = await playing();
    const { calls, spy } = countIns();
    c.setRange({ from: 4, bars: 2 }, { countIn: 0 });
    await Promise.resolve();
    await Promise.resolve();
    spy.mockRestore();
    expect(events).toEqual([]);
    expect(c.running).toBe(true);
    expect(c.range).toEqual({ from: 4, bars: 2 });
    expect(calls.some((args) => args.length >= 4)).toBe(false);
    c.stop();
    expect(events).toEqual(["stop"]);
  });
  it("counts in again on a restart after a jump", async () => {
    const { c } = await playing();
    c.setRange({ from: 4, bars: 2 }, { countIn: 0 });
    await Promise.resolve();
    await Promise.resolve();
    const { calls, spy } = countIns();
    c.setRange({ from: 4, bars: 2 });
    await Promise.resolve();
    await Promise.resolve();
    spy.mockRestore();
    expect(calls.some((args) => args.length >= 4)).toBe(true);
    c.stop();
  });
  it("while play still waits for samples, the start goes on with the new range and says it started", async () => {
    let loaded = () => {};
    const c = createClock({
      cancelScheduled: () => {},
      unlock: async () => {},
      click: () => {},
      loading: true,
      whenLoaded: () => new Promise<void>((done) => (loaded = done)),
    } as never);
    const events: string[] = [];
    for (const name of ["loading", "start", "stop"] as const)
      c.on(name, () => events.push(name));
    const { calls, spy } = countIns();
    const started = c.start({ countIn: 1 });
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(["loading"]);
    c.setRange({ from: 4, bars: 2 }, { countIn: 0 });
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(["loading"]);
    loaded();
    await started;
    spy.mockRestore();
    // The play button's loading cue ends on "start"; the count-in asked for with play is heard.
    expect(events).toEqual(["loading", "start"]);
    expect(calls.filter((args) => args.length >= 4)).toHaveLength(1);
    expect(c.running).toBe(true);
    c.stop();
  });
});

describe("stopping", () => {
  it("drops the beats still due in the look-ahead, so nothing is queued after Stop", async () => {
    const tone = Tone as unknown as { now: () => number };
    const c = clock();
    const heard: number[] = [];
    const before = transport.repeats.length;
    c.onBeat(({ time }) => heard.push(time));
    c.every("4n", ({ time }) => heard.push(time));
    const [beat, every] = transport.repeats.slice(before);
    const now = vi.spyOn(tone, "now").mockReturnValue(1000);
    (transport as unknown as { state: string }).state = "started";
    c.stop();
    (transport as unknown as { state: string }).state = "stopped";
    now.mockRestore();
    beat!(192 * 5); // before the stop's time (1000)
    every!(192 * 5);
    expect(heard).toEqual([]);
    beat!(192 * 6);
    every!(192 * 6);
    expect(heard).toEqual([192 * 6, 192 * 6]);
  });

  it("starts once when Stop and Start are pressed while the sound is loading", async () => {
    const c = createClock({
      cancelScheduled: () => {},
      unlock: async () => {},
      click: () => {},
    } as never);
    let begun = 0;
    c.on("start", () => begun++);
    const first = c.start({ countIn: 1 });
    c.stop();
    const second = c.start({ countIn: 1 });
    await Promise.all([first, second]);
    expect(begun).toBe(1);
    c.stop();
  });
});
