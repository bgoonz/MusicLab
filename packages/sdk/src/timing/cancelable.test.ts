import { describe, expect, it } from "vitest";
import { createCancelable } from "./cancelable";

function fakeTimers() {
  let now = 0;
  let nextId = 1;
  const timeouts = new Map<number, { at: number; callback: () => void }>();
  return {
    now: () => now,
    setTimeout(callback: () => void, seconds: number) {
      const id = nextId++;
      timeouts.set(id, { at: now + seconds, callback });
      return id;
    },
    clearTimeout(id: number) {
      timeouts.delete(id);
    },
    advance(seconds: number) {
      now += seconds;
      for (const [id, timeout] of [...timeouts]) {
        if (timeout.at <= now) {
          timeouts.delete(id);
          timeout.callback();
        }
      }
    },
  };
}

describe("cancelable sounds", () => {
  it("plays a sound due now straight away", () => {
    const timers = fakeTimers();
    const played: number[] = [];
    createCancelable(timers).run(0.05, () => played.push(0.05));
    expect(played).toEqual([0.05]);
  });

  it("hands a later sound over before it's due, with time to spare", () => {
    const timers = fakeTimers();
    const handedAt: number[] = [];
    createCancelable(timers).run(2, () => handedAt.push(timers.now()));
    timers.advance(1.85);
    expect(handedAt).toHaveLength(0);
    timers.advance(0.06);
    expect(handedAt).toHaveLength(1);
    expect(2 - handedAt[0]!).toBeGreaterThanOrEqual(0.05);
  });

  it("keeps a sound until it is due when asked to, so a Stop just before it still drops it", () => {
    const timers = fakeTimers();
    const played: string[] = [];
    const queue = createCancelable(timers);
    queue.run(0.12, () => played.push("kept"), true);
    timers.advance(0.1);
    expect(played).toEqual([]);
    timers.advance(0.03);
    expect(played).toEqual(["kept"]);
    queue.run(0.25, () => played.push("stopped"), true);
    timers.advance(0.1);
    queue.cancel();
    timers.advance(1);
    expect(played).toEqual(["kept"]);
  });

  it("drops sounds queued for later when cancelled (Stop)", () => {
    const timers = fakeTimers();
    const sounds = createCancelable(timers);
    const played: number[] = [];
    // A bar of a band at 60 bpm, queued on its downbeat.
    for (const beat of [0.1, 1, 2, 3, 3.5])
      sounds.run(beat, () => played.push(beat));
    timers.advance(0.5);
    sounds.cancel();
    timers.advance(5);
    expect(played).toEqual([0.1]);
    expect(sounds.pending).toBe(0);
  });
});
