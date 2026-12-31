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
    // A burst of three, then one every 200 ms: at most 8 in any second, under the app's ten.
    for (const start of sent) {
      const inSecond = sent.filter(
        (at) => at >= start && at - start < 1_000,
      ).length;
      expect(inSecond).toBeLessThanOrEqual(8);
    }
  });

  it("sends separate saves at once, so a reload right after one keeps it", async () => {
    const sent: unknown[] = [];
    const saver = createSaver(async (data) => {
      sent.push(data);
    });
    await saver.save({ score: "Trio" });
    await saver.save({ speed: 60 });
    void saver.save({ score: "Little Tune" });
    // Only microtasks (the previous send settling), no timer wait: all three are sent.
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(sent).toEqual([
      { score: "Trio" },
      { speed: 60 },
      { score: "Little Tune" },
    ]);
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

  it("tells of a save too big to send, without an uncaught error", async () => {
    const send = vi.fn(async () => {});
    const onFail = vi.fn();
    const error = new RangeError("too big");
    const refused = createSaver(send, { onFail }).refuse(error);
    expect(onFail).toHaveBeenCalledWith(error);
    expect(send).not.toHaveBeenCalled();
    await expect(refused).rejects.toBe(error);
  });

  it("goes on saving during a first load that comes after its own saves", async () => {
    // A tool that saves as it goes and loads only when asked ("Load last session").
    const sent: unknown[] = [];
    const saver = createSaver(async (data) => void sent.push(data));
    await saver.save({ takes: 1 });
    let answer!: (saved: unknown) => void;
    const loading = saver.load(
      () => new Promise((resolve) => (answer = resolve)),
    );
    await vi.advanceTimersByTimeAsync(0);
    const saved = saver.save({ takes: 2 });
    answer({ takes: 1 });
    expect(await loading).toEqual({ takes: 1 });
    await vi.advanceTimersByTimeAsync(5_000);
    await saved;
    expect(sent).toEqual([{ takes: 1 }, { takes: 2 }]);
  });

  describe("a save made while the first load is under way", () => {
    /** A saver whose storage answers when told, with a save already pressed meanwhile. */
    const early = () => {
      const sent: unknown[] = [];
      const saver = createSaver(async (data) => void sent.push(data));
      let answer!: (saved: unknown) => void;
      let fail!: (error: Error) => void;
      const loading = saver.load(
        () =>
          new Promise((resolve, reject) => {
            answer = resolve;
            fail = reject;
          }),
      );
      return {
        sent,
        saver,
        loading,
        answer: (v: unknown) => answer(v),
        fail: (e: Error) => fail(e),
      };
    };

    it("never replaces what was saved with the tool's defaults", async () => {
      const { sent, saver, loading, answer } = early();
      await vi.advanceTimersByTimeAsync(0);
      const saved = saver.save({ bpm: 70, best: 0 });
      answer({ bpm: 132, best: 9 });
      expect(await loading).toEqual({ bpm: 132, best: 9 });
      await saved;
      expect(sent).toEqual([]);
      // From then on every save goes, as always.
      await saver.save({ bpm: 133, best: 9 });
      expect(sent).toEqual([{ bpm: 133, best: 9 }]);
    });

    it("goes, the newest of them, when nothing was saved before", async () => {
      const { sent, saver, loading, answer } = early();
      await vi.advanceTimersByTimeAsync(0);
      void saver.save({ bpm: 71 });
      const last = saver.save({ bpm: 72 });
      answer(null);
      expect(await loading).toBeNull();
      await last;
      expect(sent).toEqual([{ bpm: 72 }]);
    });

    it("doesn't go when what was saved couldn't be read", async () => {
      const { sent, saver, loading, fail } = early();
      await vi.advanceTimersByTimeAsync(0);
      const saved = saver.save({ bpm: 70 });
      fail(new Error("offline"));
      await expect(loading).rejects.toThrow("offline");
      await saved;
      expect(sent).toEqual([]);
    });
  });
});
