import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendAgain } from "./keeping-edits";

let page: { visibilityState: string; shown: () => void; online: () => void };
beforeEach(() => {
  vi.useFakeTimers();
  page = { visibilityState: "visible", shown: () => {}, online: () => {} };
  vi.stubGlobal("window", {
    addEventListener: (_: string, then: () => void) => (page.online = then),
  });
  vi.stubGlobal("document", {
    get visibilityState() {
      return page.visibilityState;
    },
    addEventListener: (_: string, then: () => void) => (page.shown = then),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** An edit that stays kept until the network lets it through. */
function edit() {
  const kind = {
    hasKept: false,
    through: false,
    flush: vi.fn(async () => {
      if (kind.through) kind.hasKept = false;
    }),
  };
  return kind;
}

it("sends a kept edit though the browser never said that it was offline", async () => {
  const kind = edit();
  sendAgain(() => [kind]);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(kind.flush).not.toHaveBeenCalled(); // nothing is kept
  kind.hasKept = true;
  await vi.advanceTimersByTimeAsync(15_000);
  expect(kind.flush).toHaveBeenCalledTimes(1);
  kind.through = true;
  await vi.advanceTimersByTimeAsync(30_000);
  expect(kind.hasKept).toBe(false);
});

it("asks less and less often, and at once when the page is shown or back online", async () => {
  const kind = edit();
  kind.hasKept = true;
  sendAgain(() => [kind]);
  await vi.advanceTimersByTimeAsync(3_600_000);
  const tries = kind.flush.mock.calls.length;
  expect(tries).toBeGreaterThan(12);
  expect(tries).toBeLessThan(20);
  page.visibilityState = "hidden";
  page.shown();
  expect(kind.flush).toHaveBeenCalledTimes(tries);
  page.visibilityState = "visible";
  page.shown();
  await vi.advanceTimersByTimeAsync(0);
  expect(kind.flush).toHaveBeenCalledTimes(tries + 1);
  page.online();
  await vi.advanceTimersByTimeAsync(0);
  expect(kind.flush).toHaveBeenCalledTimes(tries + 2);
});
