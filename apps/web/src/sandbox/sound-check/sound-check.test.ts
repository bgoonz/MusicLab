import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputFrame } from "../input";

const RATE = 48_000;
/** How late the fake room hears what is played, in seconds, and how loud (by round). */
let delay = 0.05;
let loudness: (round: number) => number = () => 0.1;

/** A context on the page's clock whose output the fake microphone hears. */
class FakeContext {
  state = "running";
  sampleRate = RATE;
  baseLatency = 0.005;
  outputLatency = 0.02;
  destination = {};
  resumed = 0;
  plays: { time: number; data: Float32Array; round: number }[] = [];
  rounds = 0;
  get currentTime() {
    return performance.now() / 1000;
  }
  async resume() {
    this.resumed += 1;
    this.state = "running";
  }
  createBuffer(_: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createGain() {
    this.rounds += 1;
    return { gain: { value: 1 }, connect() {}, disconnect() {} };
  }
  createBufferSource() {
    const round = this.rounds - 1;
    const source = {
      buffer: null as null | { getChannelData(): Float32Array },
      connect() {},
      disconnect() {},
      stop() {},
      start: (time: number) =>
        this.plays.push({ time, data: source.buffer!.getChannelData(), round }),
    };
    return source;
  }
}

class FakeBroker {
  static made: FakeBroker[] = [];
  open = false;
  disposed = 0;
  context = new FakeContext();
  track = { getSettings: () => ({ echoCancellation: false }) };
  #taps = new Set<(frame: InputFrame) => void>();
  #timer: ReturnType<typeof setInterval> | undefined;
  constructor() {
    FakeBroker.made.push(this);
  }
  get hearsOnsets() {
    return this.open;
  }
  get microphone() {
    return this.open ? { context: this.context, track: this.track } : null;
  }
  async start() {
    this.open = true;
  }
  dispose() {
    this.disposed += 1;
    clearInterval(this.#timer);
  }
  listenFrames(listener: (frame: InputFrame) => void) {
    this.#taps.add(listener);
    let sent = Math.round(this.context.currentTime * RATE);
    this.#timer = setInterval(() => {
      const now = Math.round(this.context.currentTime * RATE);
      const samples = new Float32Array(now - sent);
      for (const { time, data, round } of this.context.plays) {
        const at = Math.round((time + delay) * RATE) - sent;
        for (
          let i = Math.max(0, -at);
          i < data.length && at + i < samples.length;
          i++
        )
          samples[at + i]! += loudness(round) * data[i]!;
      }
      const endsAt = now / RATE;
      for (const tap of this.#taps)
        tap({
          samples,
          endsAt,
          wallClockAt: performance.timeOrigin + endsAt * 1000,
        });
      sent = now;
    }, 40);
    return () => {
      this.#taps.delete(listener);
      clearInterval(this.#timer);
    };
  }
}
vi.mock("../input", () => ({ InputBroker: FakeBroker }));
vi.mock("../../services/sound/audio-session", () => ({
  describeAudioSession: async () => ({}),
}));

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
});
let outputs: { kind: string; label: string; deviceId: string }[] = [];
vi.stubGlobal("navigator", {
  mediaDevices: { enumerateDevices: async () => outputs },
});

const {
  needsSoundCheck,
  outputMayHaveChanged,
  runSoundCheck,
  skipSoundCheck,
  lastSoundCheckDetails,
} = await import("./sound-check");
const { loadLatency } = await import("../../services/sound/latency");
const { currentOutput, listOutputOffsets, refreshOutput, resetOutputForTests } =
  await import("../../services/sound/output-device");

const use = async (label?: string) => {
  outputs = label ? [{ kind: "audiooutput", label, deviceId: "default" }] : [];
  await refreshOutput();
};

async function check(
  options: Partial<Parameters<typeof runSoundCheck>[0]> = {},
) {
  const states: string[] = [];
  const result = runSoundCheck({
    signal: new AbortController().signal,
    onState: (state) => states.push(`${state.kind} ${state.stage}`),
    ready: async () => {},
    ...options,
  }).then(
    (value) => value,
    (error: Error) => ({ ok: "threw" as const, message: error.message }),
  );
  await vi.advanceTimersByTimeAsync(60_000);
  return { result: await result, states };
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "performance",
      "Date",
    ],
  });
  store.clear();
  outputs = [];
  resetOutputForTests();
  FakeBroker.made = [];
  delay = 0.05;
  loudness = () => 0.1;
});
afterEach(() => vi.useRealTimers());

describe("the automatic sound check", () => {
  it("measures a speaker by itself and keeps the microphone's delay, less what the browser reports", async () => {
    await use("MacBook Pro Speakers");
    expect(needsSoundCheck()).toBe(true);
    const { result, states } = await check();
    // Heard 50 ms after it was scheduled, of which the browser already reports 20.
    expect(result).toMatchObject({
      ok: true,
      latencyMs: 30,
      heard: 5,
      clicks: 5,
    });
    expect(loadLatency()).toMatchObject({ latencyMs: 30, source: "measured" });
    // Checked for taps and beat lights too: the ear hears it when the browser says (the rest is the microphone's).
    expect(listOutputOffsets()).toMatchObject([
      { offsetMs: 20, totalMs: 50, kind: "speaker" },
    ]);
    expect(states).toEqual(["checking first", "checking first", "done first"]);
    expect(needsSoundCheck()).toBe(false);
  });

  it("hears headphones that leak a little, and keeps how late they play, not the microphone's delay", async () => {
    await use("MacBook Pro Speakers");
    await check();
    await use("Bryan's AirPods");
    expect(needsSoundCheck()).toBe(true);
    delay = 0.25;
    loudness = () => 0.002;
    const { result } = await check();
    expect(result).toMatchObject({ ok: true, latencyMs: 30 });
    // 250 ms in all, 30 of it the microphone's: the sound reaches the ear 220 ms late.
    expect(listOutputOffsets()).toMatchObject([
      { offsetMs: 220, totalMs: 250, kind: "bluetooth" },
      { offsetMs: 20, kind: "speaker" },
    ]);
    expect(loadLatency()!.latencyMs).toBe(30);
    expect(needsSoundCheck()).toBe(false);
  });

  it("asks for one side at the microphone when the headphones can't be heard, and goes on by itself", async () => {
    await use("Headphones");
    loudness = (round) => (round < 3 ? 0 : 0.1);
    const ready = vi.fn(async () => {});
    const { result, states } = await check({ ready });
    expect(result.ok).toBe(true);
    expect(states.filter((state) => state === "checking hold")).toHaveLength(3);
    expect(states.at(-1)).toBe("done hold");
    expect(ready).toHaveBeenCalledOnce();
    expect(listOutputOffsets()).toMatchObject([{ kind: "wired" }]);
  });

  it("takes the microphone's part off earlier headphones once a speaker has shown what it is", async () => {
    await use("AirPods");
    delay = 0.25;
    await check();
    expect(listOutputOffsets()).toMatchObject([{ offsetMs: 250 }]);
    await use("MacBook Pro Speakers");
    delay = 0.05;
    await check();
    expect(listOutputOffsets()).toMatchObject([
      { offsetMs: 20, kind: "speaker" },
      { offsetMs: 220, kind: "bluetooth" },
    ]);
  });

  it("works out what is in use where the browser won't say (Safari)", async () => {
    await use();
    delay = 0.24;
    await check();
    expect(currentOutput().kind).toBe("bluetooth");
    expect(loadLatency()).toBeNull();
    // Devices changed, and Safari can't say to what: check again, and this time it's the speaker.
    outputMayHaveChanged();
    expect(needsSoundCheck()).toBe(true);
  });

  it("makes no number up when nothing is heard, says so, and asks again only after a week", async () => {
    await use("Headphones");
    loudness = () => 0;
    const { result } = await check();
    expect(result).toMatchObject({ ok: false, reason: "not-heard", clicks: 5 });
    expect(loadLatency()).toBeNull();
    expect(listOutputOffsets()).toEqual([]);
    expect(needsSoundCheck()).toBe(false);
    expect(lastSoundCheckDetails()).toMatchObject({
      output: "wired",
      rounds: 8,
      heard: 0,
      peak: 0,
    });
    vi.advanceTimersByTime(8 * 86_400_000);
    expect(needsSoundCheck()).toBe(true);
  });

  it("finishes well inside the time a tool waits for its microphone", async () => {
    await use("Headphones");
    loudness = () => 0;
    const before = performance.now();
    let took = 0;
    void runSoundCheck({ signal: new AbortController().signal }).then(() => {
      took = performance.now() - before;
    });
    await vi.advanceTimersByTimeAsync(120_000);
    expect(took).toBeGreaterThan(10_000);
    expect(took).toBeLessThan(40_000);
  });

  it("reuses the tool's microphone and leaves it open", async () => {
    const tool = new FakeBroker();
    tool.open = true;
    tool.context.state = "suspended";
    const { result } = await check({ broker: tool as never });
    expect(result.ok).toBe(true);
    expect(FakeBroker.made).toEqual([tool]);
    expect(tool.disposed).toBe(0);
    expect(tool.context.resumed).toBe(1);
  });

  it("says so when the microphone goes away half way", async () => {
    await use("Headphones");
    loudness = () => 0;
    setTimeout(() => (FakeBroker.made[0]!.open = false), 900);
    const { result } = await check();
    expect(result).toMatchObject({
      ok: "threw",
      message: "The microphone was disconnected.",
    });
  });

  it("stops when asked, and a skipped output isn't asked about again", async () => {
    await use("Headphones");
    const stop = new AbortController();
    setTimeout(() => stop.abort(), 900);
    const { result } = await check({ signal: stop.signal });
    expect(result).toMatchObject({
      ok: "threw",
      message: "The sound check was stopped.",
    });
    expect(FakeBroker.made[0]!.disposed).toBe(1);
    expect(needsSoundCheck()).toBe(true);
    skipSoundCheck();
    expect(needsSoundCheck()).toBe(false);
  });
});
