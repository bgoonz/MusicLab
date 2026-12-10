import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputEvent } from "@practice-lab/protocol";

/** The latency the fake microphone hears the clicks with, in ms. */
let delayMs = 42;
/** Which clicks (by index) the fake microphone hears. */
let hears: (index: number) => boolean = () => true;

class FakeParam {
  values: number[] = [];
  value = 0;
  setValueAtTime(value: number) {
    this.values.push(value);
  }
  linearRampToValueAtTime(value: number) {
    this.values.push(value);
  }
  exponentialRampToValueAtTime(value: number) {
    this.values.push(value);
  }
}

class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  type = "";
  connect(node: FakeNode) {
    return node;
  }
}

/** A running context on the page's clock (context seconds = performance.now() / 1000). */
class FakeContext {
  state = "running";
  sampleRate = 48_000;
  baseLatency = 0.005;
  outputLatency = 0;
  destination = new FakeNode();
  resumed = 0;
  starts: number[] = [];
  onClick: (time: number) => void = () => {};
  get currentTime() {
    return performance.now() / 1000;
  }
  resume() {
    this.resumed += 1;
    this.state = "running";
    return Promise.resolve();
  }
  createGain() {
    return new FakeNode();
  }
  createOscillator() {
    const node = Object.assign(new FakeNode(), {
      start: (time: number) => {
        this.starts.push(time);
        // Two oscillators make one click: hear it once.
        if (this.starts.length % 2 === 1) this.onClick(time);
      },
      stop: () => {},
    });
    return node;
  }
}

class FakeBroker {
  static made: FakeBroker[] = [];
  started = 0;
  disposed = 0;
  chords = false;
  open = false;
  context = new FakeContext();
  track = {
    getSettings: () => ({
      echoCancellation: false,
      autoGainControl: false,
      noiseSuppression: false,
      sampleRate: 48_000,
    }),
  };
  #taps = new Set<(event: InputEvent) => void>();
  constructor() {
    FakeBroker.made.push(this);
    let index = 0;
    this.context.onClick = (time) => {
      if (hears(index++))
        this.emit({
          kind: "onset",
          level: 0.4,
          at: performance.timeOrigin + time * 1000 + delayMs,
        });
    };
  }
  emit(event: InputEvent) {
    for (const tap of this.#taps) tap(event);
  }
  listen(listener: (event: InputEvent) => void) {
    this.#taps.add(listener);
    return () => this.#taps.delete(listener);
  }
  get hearsOnsets() {
    return this.open && !this.chords;
  }
  get microphone() {
    return this.open ? { context: this.context, track: this.track } : null;
  }
  async start() {
    this.started += 1;
    this.open = true;
  }
  dispose() {
    this.disposed += 1;
    this.open = false;
  }
}

vi.mock("./input", () => ({ InputBroker: FakeBroker }));
const saved: unknown[] = [];
vi.mock("../services/latency", () => ({
  saveLatency: (value: unknown) => saved.push(value),
}));

const {
  measureLatency,
  lastCalibrationDetails,
  click,
  CLICK_PEAK,
  CLICK_SECONDS,
  CALIBRATION_CLICKS,
} = await import("./calibration");

async function measure(broker?: FakeBroker) {
  const result = measureLatency({
    broker: broker as never,
  });
  await vi.runAllTimersAsync();
  return result;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  FakeBroker.made = [];
  saved.length = 0;
  delayMs = 42;
  hears = () => true;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("measuring microphone latency", () => {
  it("measures the delay the microphone hears the clicks with, and saves it", async () => {
    const result = await measure();
    expect(result).toMatchObject({ ok: true, latencyMs: 42, heard: 8 });
    expect(saved).toEqual([{ latencyMs: 42, source: "measured", spreadMs: 0 }]);
  });

  it("plays the clicks on the microphone's own running context, not a new one", async () => {
    await measure();
    const [broker] = FakeBroker.made;
    expect(broker!.context.starts).toHaveLength(CALIBRATION_CLICKS * 2);
    expect(broker!.started).toBe(1);
    expect(broker!.disposed).toBe(1);
  });

  it("reuses the tool's microphone when it is already listening for attacks", async () => {
    const tool = new FakeBroker();
    tool.open = true;
    const result = await measure(tool);
    expect(result.ok).toBe(true);
    expect(FakeBroker.made).toEqual([tool]);
    expect(tool.started).toBe(0);
    // The tool keeps its microphone.
    expect(tool.disposed).toBe(0);
    expect(lastCalibrationDetails()?.sharedMicrophone).toBe(true);
  });

  it("opens its own when the tool listens for chords (no attacks there)", async () => {
    const tool = new FakeBroker();
    tool.open = true;
    tool.chords = true;
    await measure(tool);
    expect(FakeBroker.made).toHaveLength(2);
    expect(tool.disposed).toBe(0);
    expect(FakeBroker.made[1]!.disposed).toBe(1);
  });

  it("resumes a context the microphone left suspended before it plays", async () => {
    hears = () => true;
    const tool = new FakeBroker();
    tool.open = true;
    tool.context.state = "suspended";
    await measure(tool);
    expect(tool.context.resumed).toBe(1);
  });

  it("fails clearly when the clicks weren't heard, and keeps details for a screenshot", async () => {
    hears = (index) => index < 2; // the 1.0 (2) report: 2 of 8
    const result = await measure();
    expect(result).toMatchObject({ ok: false, reason: "not-heard", heard: 2 });
    expect(saved).toEqual([]);
    expect(lastCalibrationDetails()).toMatchObject({
      sharedMicrophone: false,
      contextState: "running",
      sampleRate: 48_000,
      attacks: 2,
      loudestAttack: 0.4,
      heard: 2,
      clicks: 8,
      track: { echoCancellation: false },
    });
  });

  it("records the error when measuring was stopped", async () => {
    const stop = new AbortController();
    const result = measureLatency({ signal: stop.signal });
    const caught = result.catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(900);
    stop.abort();
    await vi.runAllTimersAsync();
    expect(await caught).toBe("Measuring was stopped.");
    expect(lastCalibrationDetails()?.error).toBe("Measuring was stopped.");
  });
});

describe("the calibration click", () => {
  it("is loud and short: full level for an instant, gone in 90 ms", () => {
    const context = new FakeContext();
    const gains: FakeNode[] = [];
    context.createGain = () => {
      const node = new FakeNode();
      gains.push(node);
      return node;
    };
    click(context as unknown as BaseAudioContext, 1);
    expect(CLICK_PEAK).toBe(1);
    expect(CLICK_SECONDS).toBeLessThanOrEqual(0.1);
    expect(Math.max(...gains[0]!.gain.values)).toBe(CLICK_PEAK);
    // A square and a triangle, both starting on the click.
    expect(context.starts).toEqual([1, 1]);
  });
});
