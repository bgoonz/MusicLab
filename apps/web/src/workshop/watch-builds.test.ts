import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AWAY_MS, LOOK_AGAIN_MS, watchForBuilds } from "./watch-builds";

let listener = () => {};
const page = { visibilityState: "visible" };
const turn = (to: "visible" | "hidden") => {
  page.visibilityState = to;
  listener();
};

beforeEach(() => {
  vi.useFakeTimers();
  page.visibilityState = "visible";
  vi.stubGlobal("document", {
    get visibilityState() {
      return page.visibilityState;
    },
    addEventListener: (_: string, on: () => void) => (listener = on),
    removeEventListener: () => (listener = () => {}),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("looks at once when one waits, and again only while one runs", async () => {
  const look = vi
    .fn(async () => ({ running: false }))
    .mockResolvedValueOnce({ running: true });
  const stop = watchForBuilds(true, look);
  await vi.advanceTimersByTimeAsync(0);
  expect(look).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(LOOK_AGAIN_MS);
  expect(look).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(10 * LOOK_AGAIN_MS);
  expect(look).toHaveBeenCalledTimes(2);
  stop();
});

it("asks nothing while hidden, and looks on coming back when one runs or after a while away", async () => {
  const look = vi.fn(async () => ({ running: true }));
  const stop = watchForBuilds(true, look);
  await vi.advanceTimersByTimeAsync(0);
  turn("hidden");
  await vi.advanceTimersByTimeAsync(10 * LOOK_AGAIN_MS);
  expect(look).toHaveBeenCalledTimes(1);
  turn("visible");
  await vi.advanceTimersByTimeAsync(0);
  expect(look).toHaveBeenCalledTimes(2);
  stop();

  const idle = vi.fn(async () => ({ running: false }));
  const stopIdle = watchForBuilds(false, idle);
  turn("visible");
  expect(idle).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(AWAY_MS);
  turn("visible");
  expect(idle).toHaveBeenCalledTimes(1);
  stopIdle();
  await vi.advanceTimersByTimeAsync(AWAY_MS);
  turn("visible");
  expect(idle).toHaveBeenCalledTimes(1);
});
