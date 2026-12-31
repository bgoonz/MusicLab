import { describe, expect, it } from "vitest";
import {
  connectLockScreen,
  DECIDE_AFTER_MS,
  ROUTE_LOST_WINDOW_MS,
} from "./lock-screen";

/** The iPhone app with a tool playing: the screen, the clock, the lock screen and the app's input. */
function lockedPhone({ withSession = true, label = "" } = {}) {
  let time = 0;
  let hidden = false;
  const timers: { at: number; callback: () => void }[] = [];
  const inputs: ((event: { kind: string }) => void)[] = [];
  const handlers = new Map<string, (() => void) | null>();
  const log: string[] = [];
  let check: (() => boolean) | null = null;
  const clock = {
    running: true,
    stop() {
      this.running = false;
      log.push("clock.stop");
    },
  };
  const mediaSession = {
    metadata: null as unknown,
    setActionHandler(action: string, handler: (() => void) | null) {
      handlers.set(action, handler);
    },
  };
  connectLockScreen({
    title: "Standard Metronome",
    onInput: (listener) => inputs.push(listener),
    session: {
      onSuspended(next) {
        check = next;
      },
      resume: () => log.push("resume"),
    },
    clock,
    sound: { stopAll: () => log.push("stopAll") },
    startStop: () =>
      label
        ? ({
            getAttribute: () => null,
            closest: () => null,
            textContent: label,
            click: () => log.push("press"),
          } as unknown as Element)
        : null,
    mediaSession: () => (withSession ? mediaSession : undefined),
    metadata: (init) => ({ ...init }),
    hidden: () => hidden,
    now: () => time,
    setTimeout: (callback, ms) => void timers.push({ at: time + ms, callback }),
  });
  return {
    clock,
    log,
    mediaSession,
    handlers,
    lock: () => (hidden = true),
    unlock: () => (hidden = false),
    /** WebKit suspended the context: true when it is left suspended. */
    suspend: () => check?.() ?? false,
    input: (kind: string) => inputs.forEach((listener) => listener({ kind })),
    wait(ms: number) {
      time += ms;
      for (const timer of timers.filter((t) => t.at <= time)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.callback();
      }
    },
  };
}

describe("the lock screen (iPhone app, phone app plan M12)", () => {
  it("shows the tool's name with Practice Lab under it", () => {
    const phone = lockedPhone();
    expect(phone.mediaSession.metadata).toEqual({
      title: "Standard Metronome",
      artist: "Practice Lab",
    });
    expect([...phone.handlers.keys()]).toEqual(["pause", "stop"]);
  });

  it("takes a suspend with the screen locked as the musician's Pause, and stops the tool", () => {
    const phone = lockedPhone();
    phone.lock();
    expect(phone.suspend()).toBe(true);
    expect(phone.log).toEqual([]);
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["clock.stop", "stopAll"]);
    expect(phone.clock.running).toBe(false);
  });

  it("presses the Stop of a tool that keeps its own time, such as a score", () => {
    const phone = lockedPhone({ label: "Stop" });
    phone.lock();
    phone.suspend();
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["press", "clock.stop", "stopAll"]);
  });

  it("decides once for several suspends in a row", () => {
    const phone = lockedPhone();
    phone.lock();
    phone.suspend();
    phone.suspend();
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["clock.stop", "stopAll"]);
  });

  it("leaves a suspend with the screen on to be resumed, as before", () => {
    const phone = lockedPhone();
    expect(phone.suspend()).toBe(false);
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual([]);
  });

  it("plays on from the speaker when headphones went away just before", () => {
    const phone = lockedPhone();
    phone.lock();
    phone.input("route-lost");
    phone.wait(ROUTE_LOST_WINDOW_MS - 100);
    expect(phone.suspend()).toBe(false);
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual([]);
  });

  it("plays on when the headphones' notice comes just after the suspend", () => {
    const phone = lockedPhone();
    phone.lock();
    expect(phone.suspend()).toBe(true);
    phone.wait(100);
    phone.input("route-lost");
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["resume"]);
    expect(phone.clock.running).toBe(true);
  });

  it("still takes a Pause long after the headphones went", () => {
    const phone = lockedPhone();
    phone.input("route-lost");
    phone.wait(ROUTE_LOST_WINDOW_MS + 1000);
    phone.lock();
    expect(phone.suspend()).toBe(true);
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["clock.stop", "stopAll"]);
  });

  it("the Pause and Stop handlers stop the tool too", () => {
    const phone = lockedPhone();
    phone.handlers.get("pause")?.();
    expect(phone.log).toEqual(["clock.stop", "stopAll"]);
  });

  it("works where there is no media session", () => {
    const phone = lockedPhone({ withSession: false });
    phone.lock();
    expect(phone.suspend()).toBe(true);
    phone.wait(DECIDE_AFTER_MS);
    expect(phone.log).toEqual(["clock.stop", "stopAll"]);
  });
});
