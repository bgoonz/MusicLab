import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("tone", () => ({}));
vi.mock("./sound", () => ({
  INSTRUMENTS: ["piano", "sine"],
  SOUND_INTERNAL: Symbol("sound internal"),
  createSound: () => {
    throw new Error("tests make their own engines");
  },
}));

const { createRecoverableSound, RESUME_WAIT_MS, FRESH_WAIT_MS } =
  await import("./sound-recovery");
const { createAudioSession } = await import("./audio-session");
const { onSoundRenew } = await import("./sound-renew");

/** A stand-in audio context: running, or paused with resume() answering or never answering. */
interface FakeContext {
  state: string;
  stuck: boolean;
  closed: boolean;
}

function world(firstPress: { startOnFirstPress?: boolean } = {}) {
  const contexts: FakeContext[] = [
    { state: "suspended", stuck: false, closed: false },
  ];
  /** New contexts are paused too. */
  const options = { stuckNew: false };
  const current = () => contexts[contexts.length - 1]!;
  const resume = () => {
    const context = current();
    if (context.stuck) return new Promise<void>(() => {});
    context.state = "running";
    return Promise.resolve();
  };
  const engines: {
    clicks: number;
    volume: number;
    effectsSet: Map<string, unknown>;
    load: ReturnType<typeof vi.fn>;
    drones: {
      pitch: unknown;
      options: Record<string, unknown>;
      stopped: boolean;
    }[];
  }[] = [];
  function engine() {
    const made = {
      context: current(),
      volume: 1,
      loaded: new Set<string>(),
      effectsSet: new Map<string, unknown>(),
      drones: [] as {
        pitch: unknown;
        options: Record<string, unknown>;
        stopped: boolean;
      }[],
      clicks: 0,
      unlock: vi.fn(() => resume()),
      click: vi.fn(() => {
        made.clicks += 1;
      }),
      isLoaded: (name: string) => made.loaded.has(name),
      load: vi.fn(async (...names: string[]) => {
        for (const name of names) made.loaded.add(name);
      }),
      effects: (bus: string, settings?: unknown) => {
        if (settings !== undefined) made.effectsSet.set(bus, settings);
        return (
          made.effectsSet.get(bus) ?? {
            eq: null,
            reverb: 0,
            delay: null,
            drive: 0,
          }
        );
      },
      drone: (pitch: unknown, options: Record<string, unknown> = {}) => {
        const drone = { pitch, options: { ...options }, stopped: false };
        made.drones.push(drone);
        return {
          setPitch: (next: unknown) => void (drone.pitch = next),
          setVolume: (volume: number) => void (drone.options.volume = volume),
          stop: () => void (drone.stopped = true),
        };
      },
      stopAll: () => {
        for (const drone of made.drones) drone.stopped = true;
      },
      cancelScheduled: () => {},
    };
    engines.push(made);
    return made;
  }
  const onFail = vi.fn();
  const recovery = createRecoverableSound(
    createAudioSession({ session: () => undefined }),
    {
      ...firstPress,
      standInContext: () => {
        contexts[0]!.state = "stand-in";
      },
      onFail,
      create: () => engine() as never,
      state: () => current().state,
      resume,
      freshContext: () => {
        const old = current();
        contexts.push({
          state: "suspended",
          stuck: options.stuckNew,
          closed: false,
        });
        return {
          close: async () => {
            old.closed = true;
          },
        };
      },
    },
  );
  /** The phone pauses the context and its resume() stops answering. */
  const pause = (state = "suspended") => {
    current().state = state;
    current().stuck = true;
  };
  return {
    contexts,
    current,
    engines,
    recovery,
    onFail,
    sound: recovery.sound,
    pause,
    options,
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("lab.sound before the first press (S-6)", () => {
  it("is built on a stand-in, and the first press moves it to a real context made in the press", async () => {
    const w = world({ startOnFirstPress: true });
    expect(w.contexts).toHaveLength(1);
    expect(w.contexts[0]!.state).toBe("stand-in");
    w.sound.volume = 0.5;
    const rebound: string[] = [];
    onSoundRenew(w.sound, () => {
      rebound.push("before");
      return () => rebound.push("after");
    });
    await w.sound.unlock();
    expect(w.contexts).toHaveLength(2);
    expect(w.contexts[0]!.closed).toBe(true);
    expect(w.current().state).toBe("running");
    expect(w.engines).toHaveLength(2);
    expect(w.engines[1]!.volume).toBe(0.5);
    expect(rebound).toEqual(["before", "after"]);
    // Later presses don't make another.
    await w.sound.unlock();
    expect(w.contexts).toHaveLength(2);
  });

  it("a start before any press makes the real context and waits for the browser, as before", async () => {
    const w = world({ startOnFirstPress: true });
    w.options.stuckNew = true;
    let started = false;
    void w.sound.unlock().then(() => (started = true));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(started).toBe(false);
    expect(w.contexts).toHaveLength(2);
    // The press: the context answers.
    w.current().stuck = false;
    await w.sound.unlock();
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toBe(true);
    expect(w.contexts).toHaveLength(2);
  });

  it("without the option, the first context is the real one", async () => {
    const w = world();
    await w.sound.unlock();
    expect(w.contexts).toHaveLength(1);
    expect(w.current().state).toBe("running");
  });
});

describe("lab.sound after the phone paused it", () => {
  it("before sound ever ran, unlock waits for the browser, and nothing is replaced", async () => {
    const w = world();
    w.pause();
    let done = false;
    void w.sound.unlock().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(done).toBe(false);
    expect(w.contexts).toHaveLength(1);
  });

  it("before sound ever ran, a later press asks again and ends the waiting start (a finger going down on an iPhone)", async () => {
    const w = world();
    w.pause();
    let first = false;
    void w.sound.unlock().then(() => (first = true));
    await vi.advanceTimersByTimeAsync(500);
    expect(first).toBe(false);
    // The press: this time the context answers.
    w.current().stuck = false;
    let second = false;
    void w.sound.unlock().then(() => (second = true));
    await vi.advanceTimersByTimeAsync(10);
    expect(w.current().state).toBe("running");
    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(w.contexts).toHaveLength(1);
  });

  it("sets the effects after the clock has its tempo back, which a delay in beats is worked out from", async () => {
    const w = world();
    await w.sound.unlock();
    w.sound.effects("lead", { delay: { time: "8n", wet: 0.3 } } as never);
    let set: unknown;
    onSoundRenew(w.sound, () => () => {
      set = w.engines[1]!.effectsSet.get("lead");
    });
    w.pause();
    const started = w.sound.unlock();
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS);
    await started;
    expect(set).toBeUndefined();
    expect(w.engines[1]!.effectsSet.has("lead")).toBe(true);
  });

  it("a context that played before and won't resume is replaced, carrying volume, effects, samples and drones", async () => {
    const w = world();
    await w.sound.unlock();
    w.sound.volume = 0.5;
    w.sound.effects("band", { reverb: 0.3 } as never);
    await w.sound.load("piano" as never);
    const drone = w.sound.drone("A3", { volume: 0.4 });
    drone.setPitch("D3");
    const rebound: string[] = [];
    onSoundRenew(w.sound, () => {
      rebound.push("before");
      return () => rebound.push("after");
    });

    w.pause();
    const started = w.sound.unlock();
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS);
    await started;

    expect(w.contexts).toHaveLength(2);
    expect(w.contexts[0]!.closed).toBe(true);
    expect(w.current().state).toBe("running");
    expect(rebound).toEqual(["before", "after"]);
    const now = w.engines[1]!;
    expect(now.volume).toBe(0.5);
    expect(now.effectsSet.get("band")).toEqual({ reverb: 0.3 });
    expect(now.load).toHaveBeenCalledWith("piano");
    expect(now.drones).toEqual([
      { pitch: "D3", options: { volume: 0.4, fade: 0.05 }, stopped: false },
    ]);
    // The same handle and the same lab.sound drive the new engine.
    drone.stop();
    expect(now.drones[0]!.stopped).toBe(true);
    w.sound.click();
    expect(now.clicks).toBe(1);
  });

  it("after the page comes back without its sound, the next press replaces the context at once, inside the press", async () => {
    const w = world();
    await w.sound.unlock();
    w.pause();
    w.recovery.pageShown();
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS);
    expect(w.contexts).toHaveLength(1);

    const started = w.sound.unlock();
    // Replaced and resumed before anything awaited: a phone only lets a press start a new context.
    expect(w.contexts).toHaveLength(2);
    expect(w.current().state).toBe("running");
    await started;
  });

  it("sound that comes back by itself later is left as it is at the next press", async () => {
    const w = world();
    await w.sound.unlock();
    w.pause();
    w.recovery.pageShown();
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS);
    w.current().state = "running";
    w.current().stuck = false;
    await w.sound.unlock();
    expect(w.contexts).toHaveLength(1);
  });

  it("an interrupted context is replaced by the next press", async () => {
    const w = world();
    await w.sound.unlock();
    w.pause("interrupted");
    const started = w.sound.unlock();
    expect(w.contexts).toHaveLength(2);
    await started;
  });

  it("a page that comes back with its sound running replaces nothing", async () => {
    const w = world();
    await w.sound.unlock();
    w.recovery.pageShown();
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS * 3);
    await w.sound.unlock();
    expect(w.contexts).toHaveLength(1);
  });

  it("when even a fresh context won't start, unlock fails (the tool can say so) and the next press tries another", async () => {
    const w = world();
    await w.sound.unlock();
    w.pause();
    w.options.stuckNew = true;
    const started = w.sound.unlock();
    // Two presses waiting on the same start: one failure.
    const failed = expect(started).rejects.toThrow("The sound didn't start");
    const sameStart = expect(w.sound.unlock()).rejects.toThrow("didn't start");
    await vi.advanceTimersByTimeAsync(RESUME_WAIT_MS + FRESH_WAIT_MS);
    await failed;
    await sameStart;
    expect(w.onFail).toHaveBeenCalledTimes(1);
    expect(w.contexts).toHaveLength(2);

    // The phone lets go: the next press makes another context, and it runs.
    w.options.stuckNew = false;
    const again = w.sound.unlock();
    expect(w.contexts).toHaveLength(3);
    await again;
    expect(w.current().state).toBe("running");
  });

  it("keeps functions the SDK puts on lab.sound (the activity wrapper) across a replacement", async () => {
    const w = world();
    await w.sound.unlock();
    const original = w.sound.click;
    let wrapped = 0;
    w.sound.click = ((...args: unknown[]) => {
      wrapped += 1;
      return (original as (...a: unknown[]) => unknown)(...args);
    }) as never;
    w.pause("interrupted");
    await w.sound.unlock();
    w.sound.click();
    expect(wrapped).toBe(1);
    expect(w.engines[1]!.clicks).toBe(1);
    expect("click" in w.sound).toBe(true);
  });
});
