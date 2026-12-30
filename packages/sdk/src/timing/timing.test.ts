import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";
import { BLUETOOTH_USUAL_S } from "../input/calibration";

// A stand-in audio context whose clock and latency figures the test sets. Nothing plays.
const context = {
  currentTime: 100,
  outputLatency: 0,
  baseLatency: 0,
};
vi.mock("tone", () => ({
  getContext: () => ({ rawContext: context }),
  getTransport: () => ({}),
  getDraw: () => ({ schedule: () => {}, cancel: () => {} }),
}));
/** What the browser's output timestamp says is heard now, seconds behind the context's clock. */
let accountedFor = 0;
vi.mock("../input/time", () => ({
  wallClockToAudioTime: () => context.currentTime - accountedFor,
}));

const { createTiming } = await import("./timing");
import type { OutputInfo } from "./timing";

function setup(output?: OutputInfo) {
  let send: (event: InputEvent) => void = () => {};
  const saveOutputOffset = vi.fn();
  const sound = {
    click: vi.fn(),
    unlock: vi.fn(async () => {}),
    cancelScheduled: vi.fn(),
  };
  const stopClock = vi.fn();
  const timing = createTiming(
    {
      output,
      onInput: (listener) => {
        send = listener;
      },
      saveOutputOffset,
    },
    sound as never,
    stopClock,
  );
  return {
    timing,
    sound,
    stopClock,
    saveOutputOffset,
    send: (event: InputEvent) => send(event),
  };
}

type Setup = ReturnType<typeof setup>;

/** Run a measurement, tapping `latency` seconds after each click that counts (or only `taps` of them). */
async function measure(
  t: Setup,
  latency: number,
  options: Parameters<Setup["timing"]["begin"]>[0] = {},
  taps = 8,
) {
  const measurement = await t.timing.begin(options);
  const clicks = t.sound.click.mock.calls.map(([time]) => time as number);
  for (const click of clicks.slice(4, 4 + taps)) {
    context.currentTime = click + latency;
    measurement.tap();
  }
  context.currentTime = clicks.at(-1)! + 1;
  vi.advanceTimersByTime(20_000);
  return { measurement, result: await measurement.done };
}

beforeEach(() => {
  vi.useFakeTimers();
  context.currentTime = 100;
  context.outputLatency = 0;
  context.baseLatency = 0;
  accountedFor = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("lab.timing before anything is measured", () => {
  it("uses the browser's own figure: outputLatency, else baseLatency, else 0", () => {
    const { timing } = setup();
    expect(timing.offset).toBe(0);
    context.baseLatency = 0.01;
    expect(timing.offset).toBe(0.01);
    context.outputLatency = 0.025;
    expect(timing.offset).toBe(0.025);
    expect(timing.measured).toBe(false);
    expect(timing.kind).toBe("unknown");
  });

  it("on Bluetooth takes the later of the browser's figure and the phone's: an old or tiny one can't win", () => {
    const { timing } = setup({ kind: "bluetooth", guessMs: 180 });
    context.baseLatency = 0.005;
    expect(timing.offset).toBeCloseTo(0.18);
    // What iOS WebKit gave in the Simulator (4 frames), and a figure kept from before the AirPods.
    context.outputLatency = 4 / 48_000;
    expect(timing.offset).toBeCloseTo(0.18);
    context.outputLatency = 0.03;
    expect(timing.offset).toBeCloseTo(0.18);
    context.outputLatency = 0.22;
    expect(timing.offset).toBeCloseTo(0.22);
    expect(timing.measured).toBe(false);
    expect(timing.kind).toBe("bluetooth");
  });

  it("on Bluetooth with no believable figure, uses a usual one; a measurement always wins", () => {
    const { timing } = setup({ kind: "bluetooth" });
    context.outputLatency = 0.01;
    expect(timing.offset).toBeCloseTo(BLUETOOTH_USUAL_S);
    const measured = setup({ kind: "bluetooth", guessMs: 180, offsetMs: 90 });
    expect(measured.timing.offset).toBeCloseTo(0.09);
  });

  it("on a speaker keeps the browser's figure, unless it is left over from Bluetooth headphones", () => {
    const { timing } = setup({ kind: "speaker", guessMs: 12 });
    context.outputLatency = 0.03;
    expect(timing.offset).toBe(0.03);
    context.outputLatency = 0.19;
    expect(timing.offset).toBeCloseTo(0.012);
  });

  it("reads outputLatency from the native context behind Tone's wrapper", () => {
    const { timing } = setup({ kind: "speaker", guessMs: 18 });
    const wrapped = context as unknown as {
      _nativeContext?: { outputLatency: number };
    };
    context.baseLatency = 0.005;
    wrapped._nativeContext = { outputLatency: 0 };
    expect(timing.offset).toBeCloseTo(0.018);
    wrapped._nativeContext = { outputLatency: 0.016 };
    expect(timing.offset).toBe(0.016);
    delete wrapped._nativeContext;
  });

  it("follows the app's output event and tells onChange", () => {
    const t = setup();
    const changed = vi.fn();
    t.timing.onChange(changed);
    t.send({ kind: "output", output: { kind: "bluetooth", offsetMs: 200 } });
    expect(t.timing.offset).toBeCloseTo(0.2);
    expect(t.timing.measured).toBe(true);
    expect(t.timing.kind).toBe("bluetooth");
    expect(changed).toHaveBeenCalledTimes(1);
    // The app forgot it: back to the browser's figure.
    context.outputLatency = 0.02;
    t.send({ kind: "output", output: { kind: "wired" } });
    expect(t.timing.offset).toBe(0.02);
    expect(t.timing.measured).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});

describe("lab.timing.begin", () => {
  it("plays 12 clicks, reads the offset from the taps, keeps it and tells the app once", async () => {
    const t = setup();
    const changed = vi.fn();
    t.timing.onChange(changed);
    const onClick = vi.fn();
    const { result } = await measure(t, 0.19, { kind: "bluetooth", onClick });
    expect(t.stopClock).toHaveBeenCalled();
    expect(t.sound.click).toHaveBeenCalledTimes(12);
    expect(onClick).toHaveBeenCalledTimes(12);
    expect(onClick).toHaveBeenNthCalledWith(4, 4, false);
    expect(onClick).toHaveBeenNthCalledWith(5, 5, true);
    expect(result).toMatchObject({ ok: true, heard: 8 });
    if (!result.ok) return;
    expect(Math.abs(result.latencyMs - 190)).toBeLessThanOrEqual(1);
    expect(t.timing.offset).toBeCloseTo(result.latencyMs / 1000);
    expect(t.timing.measured).toBe(true);
    expect(t.timing.kind).toBe("bluetooth");
    expect(t.timing.measuring).toBe(false);
    expect(t.saveOutputOffset).toHaveBeenCalledTimes(1);
    expect(t.saveOutputOffset).toHaveBeenCalledWith({
      offsetMs: result.latencyMs,
      spreadMs: result.spreadMs,
      taps: 8,
      kind: "bluetooth",
    });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("changes nothing when the measurement fails", async () => {
    const t = setup({ kind: "speaker", offsetMs: 20 });
    const changed = vi.fn();
    t.timing.onChange(changed);
    const { result } = await measure(t, 0.1, {}, 2);
    expect(result).toMatchObject({ ok: false, reason: "not-heard" });
    expect(t.timing.offset).toBeCloseTo(0.02);
    expect(t.timing.kind).toBe("speaker");
    expect(t.saveOutputOffset).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
    expect(t.timing.measuring).toBe(false);
  });

  it("cancel() rejects done, stops the clicks and keeps the old offset", async () => {
    const t = setup({ kind: "wired", offsetMs: 30 });
    const measurement = await t.timing.begin();
    expect(t.timing.measuring).toBe(true);
    measurement.cancel();
    await expect(measurement.done).rejects.toThrow("Measuring was stopped.");
    expect(t.sound.cancelScheduled).toHaveBeenCalled();
    expect(t.timing.measuring).toBe(false);
    expect(t.timing.offset).toBeCloseTo(0.03);
    // A tap after cancelling counts for nothing, and the timer that would finish it is gone.
    measurement.tap();
    vi.advanceTimersByTime(20_000);
    expect(t.saveOutputOffset).not.toHaveBeenCalled();
    // And a new one can start.
    const again = await t.timing.begin();
    again.cancel();
  });

  it("refuses a second measurement while one is running", async () => {
    const t = setup();
    const measurement = await t.timing.begin();
    await expect(t.timing.begin()).rejects.toThrow("Already measuring.");
    measurement.cancel();
  });

  it("forget() goes back to the browser's figure", () => {
    const t = setup({ kind: "speaker", offsetMs: 40 });
    context.outputLatency = 0.01;
    t.timing.forget();
    expect(t.timing.measured).toBe(false);
    expect(t.timing.offset).toBe(0.01);
  });
});

describe("lab.timing.unreported (the part lab.mic still takes off)", () => {
  it("is 0 on a speaker, on an unknown output and until measured", () => {
    accountedFor = 0.02;
    expect(setup({ kind: "speaker", offsetMs: 60 }).timing.unreported).toBe(0);
    expect(setup({ kind: "unknown", offsetMs: 60 }).timing.unreported).toBe(0);
    expect(setup({ kind: "bluetooth" }).timing.unreported).toBe(0);
  });

  it("is the measured offset less what the browser already allows for, with headphones", () => {
    accountedFor = 0.03;
    const { timing } = setup({ kind: "bluetooth", offsetMs: 200 });
    expect(timing.unreported).toBeCloseTo(0.17);
    expect(
      setup({ kind: "wired", offsetMs: 50 }).timing.unreported,
    ).toBeCloseTo(0.02);
  });
});

describe("lab.timing.measure and the app's Measure", () => {
  it("rejects with a clear error when nothing presents the dialog", async () => {
    const { timing } = setup();
    await expect(timing.measure()).rejects.toThrow(/begin\(\)/);
  });

  it("the app's timing-measure event opens the presenter (as components.ts wires it)", async () => {
    const t = setup();
    const present = vi.fn(async () => null);
    const remove = t.timing.setPresenter(present);
    t.timing.onMeasureRequest(() => {
      void t.timing.measure();
    });
    t.send({ kind: "timing-measure" });
    expect(present).toHaveBeenCalledTimes(1);
    await expect(t.timing.measure()).resolves.toBeNull();
    remove();
    await expect(t.timing.measure()).rejects.toThrow();
  });
});
