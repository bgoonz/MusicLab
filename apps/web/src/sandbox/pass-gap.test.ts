import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createEndWatch, createPassGap } from "./pass-gap";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("waits between two passes, then plays again", () => {
  const gap = createPassGap();
  const next = vi.fn();
  gap.wait(next, 2);
  expect(gap.waiting).toBe(true);
  vi.advanceTimersByTime(1_900);
  expect(next).not.toHaveBeenCalled();
  vi.advanceTimersByTime(200);
  expect(next).toHaveBeenCalledTimes(1);
  expect(gap.waiting).toBe(false);
});

it("lets the next pass finish after Stop or Play in the gap", () => {
  const gap = createPassGap();
  const next = vi.fn();
  gap.wait(next, 2);
  gap.cancel();
  // MediaPanel's finishPass does nothing while this is true: left on, the passage never looped again.
  expect(gap.waiting).toBe(false);
  vi.advanceTimersByTime(5_000);
  expect(next).not.toHaveBeenCalled();
});

it("ends a passage at its end, not at the next look a tenth of a second later", () => {
  const begun = Date.now();
  let end = 1_030;
  const ended: number[] = [];
  const watch = createEndWatch(
    () => (ended.length ? null : end - (Date.now() - begun)),
    () => ended.push(Date.now() - begun),
  );
  const timer = setInterval(() => watch.check(), 100);
  vi.advanceTimersByTime(950);
  // Moved a little further away after it was last looked at.
  end = 1_060;
  vi.advanceTimersByTime(1_000);
  clearInterval(timer);
  expect(ended).toHaveLength(1);
  expect(ended[0]).toBeGreaterThanOrEqual(1_060);
  expect(ended[0]).toBeLessThan(1_070);
});

it("ends nothing once it is stopped (paused)", () => {
  const finish = vi.fn();
  let left = 120;
  const watch = createEndWatch(() => left, finish);
  watch.check();
  watch.stop();
  left = 0;
  vi.advanceTimersByTime(1_000);
  expect(finish).not.toHaveBeenCalled();
});
