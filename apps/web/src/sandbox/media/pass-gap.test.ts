import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPassGap } from "./pass-gap";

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
