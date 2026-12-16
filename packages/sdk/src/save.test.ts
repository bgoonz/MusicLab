import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSaver } from "./save";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const busy = () => new Error("Too many requests. Try again in a moment.");

describe("lab.save, coalesced (C1, T-4)", () => {
  it("sends the first save at once and merges a burst into the newest value", async () => {
    const sent: unknown[] = [];
    const saver = createSaver(async (data) => {
      sent.push(data);
    });
    const first = saver.save({ bpm: 100 });
    expect(sent).toEqual([{ bpm: 100 }]);
    // Holding +: twenty steps in a fraction of a second.
    const later = Array.from({ length: 20 }, (_, i) =>
      saver.save({ bpm: 101 + i }),
    );
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent).toEqual([{ bpm: 100 }, { bpm: 120 }]);
    await expect(first).resolves.toBeUndefined();
    await expect(Promise.all(later)).resolves.toHaveLength(20);
  });

  it("stays under the app's ten requests a second while a slider is dragged", async () => {
    const sent: number[] = [];
    const saver = createSaver(async () => {
      sent.push(Date.now());
    });
    for (let i = 0; i < 200; i++) {
      void saver.save({ value: i });
      await vi.advanceTimersByTimeAsync(10);
    }
    await vi.advanceTimersByTimeAsync(1_000);
    const perSecond = sent.filter((at) => at - sent[0]! < 1_000).length;
    expect(perSecond).toBeLessThanOrEqual(6);
  });

  it("saves the last value even when the app says it's busy", async () => {
    const sent: unknown[] = [];
    let refuse = 2;
    const saver = createSaver(async (data) => {
      if (refuse-- > 0) throw busy();
      sent.push(data);
    });
    const saved = saver.save({ tempo: 90 });
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(saved).resolves.toBeUndefined();
    expect(sent).toEqual([{ tempo: 90 }]);
  });

  it("never sends stale data after newer data when a busy save is retried", async () => {
    const sent: unknown[] = [];
    let refuse = 1;
    const saver = createSaver(async (data) => {
      if (refuse-- > 0) throw busy();
      sent.push(data);
    });
    const old = saver.save({ v: 1 });
    void saver.save({ v: 2 });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sent).toEqual([{ v: 2 }]);
    await expect(old).resolves.toBeUndefined();
  });

  it("never rejects unseen, tells once per failure, and still rejects for a tool that awaits", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    const onFail = vi.fn();
    const saver = createSaver(
      async () => {
        throw new Error("This device couldn't keep your progress.");
      },
      { onFail },
    );
    void saver.save({ a: 1 });
    const awaited = saver.save({ a: 2 });
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(awaited).rejects.toThrow(/couldn't keep/);
    await vi.advanceTimersByTimeAsync(0);
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(onFail).toHaveBeenCalled();
  });

  it("sends what's waiting at once on flush (pagehide), without waiting for the gap", async () => {
    const sent: unknown[] = [];
    const saver = createSaver(async (data) => {
      sent.push(data);
    });
    void saver.save({ v: 1 });
    void saver.save({ v: 2 });
    expect(sent).toEqual([{ v: 1 }]);
    const flushed = saver.flush();
    expect(sent).toEqual([{ v: 1 }, { v: 2 }]);
    await flushed;
    await vi.advanceTimersByTimeAsync(1_000);
    expect(sent).toHaveLength(2);
  });
});
