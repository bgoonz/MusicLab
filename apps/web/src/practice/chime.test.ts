import { afterEach, beforeEach, expect, it, vi } from "vitest";

let made: FakeContext[] = [];
/** As Safari: silent until resumed inside a press, then free to start and stop. */
class FakeContext {
  static pressed = false;
  state = "suspended";
  currentTime = 0;
  destination = {};
  freed = false;
  started = 0;
  waiting: (() => void)[] = [];
  constructor() {
    made.push(this);
  }
  resume() {
    if (FakeContext.pressed) this.freed = true;
    if (this.freed) {
      this.state = "running";
      this.waiting.splice(0).forEach((go) => go());
      return Promise.resolve();
    }
    return new Promise<void>((go) => this.waiting.push(go));
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  createOscillator() {
    const node = {
      frequency: { value: 0 },
      connect: <T>(to: T) => to,
      start: () => (this.started += 1),
      stop: () => {},
    };
    return node;
  }
  createGain() {
    return {
      gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect: <T>(to: T) => to,
    };
  }
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", FakeContext);
  made = [];
  FakeContext.pressed = false;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("sounds with no press at the time, in the context a press made ready", async () => {
  const { chime, readyChime } = await import("./chime");
  FakeContext.pressed = true;
  readyChime();
  FakeContext.pressed = false;
  await vi.advanceTimersByTimeAsync(0);
  // At rest until the time is up.
  expect(made[0]!.state).toBe("suspended");
  await chime();
  expect(made).toHaveLength(1);
  expect(made[0]!.started).toBe(2);
  await vi.advanceTimersByTimeAsync(1_500);
  expect(made[0]!.state).toBe("suspended");
});

it("one that couldn't sound isn't heard at the next press, minutes later", async () => {
  const { chime, readyChime } = await import("./chime");
  const waiting = chime();
  await vi.advanceTimersByTimeAsync(60_000);
  FakeContext.pressed = true;
  readyChime();
  await waiting;
  expect(made[0]!.started).toBe(0);
});
