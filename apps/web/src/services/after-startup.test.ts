import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  afterFirstTool,
  afterStartup,
  firstToolFinished,
  holdForFirstTool,
} from "./after-startup";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), { setTimeout, clearTimeout }),
  );
  vi.stubGlobal("document", { readyState: "complete" });
});

afterEach(() => {
  firstToolFinished();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("leaves ordinary visits alone and lets the first practice frame finish before idle reads", () => {
  const task = vi.fn();
  afterFirstTool(task);
  expect(task).toHaveBeenCalledTimes(1);
  holdForFirstTool();
  afterStartup(task);
  const cancel = afterFirstTool(
    vi.fn(() => {
      throw new Error("unmounted");
    }),
  );
  cancel();
  vi.advanceTimersByTime(500);
  expect(task).toHaveBeenCalledTimes(1);
  firstToolFinished();
  firstToolFinished();
  expect(task).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(200);
  expect(task).toHaveBeenCalledTimes(2);
  afterFirstTool(task);
  expect(task).toHaveBeenCalledTimes(3);
});

it("cancels idle work before the frame finishes and releases on navigation", () => {
  holdForFirstTool();
  const task = vi.fn();
  const cancel = afterStartup(task);
  vi.advanceTimersByTime(500);
  cancel();
  const next = vi.fn();
  afterFirstTool(next);
  window.dispatchEvent(new Event("popstate"));
  expect(next).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(200);
  expect(task).not.toHaveBeenCalled();
});

it("does not strand background work when the frame never starts", () => {
  holdForFirstTool();
  const task = vi.fn();
  afterFirstTool(task);
  vi.advanceTimersByTime(6000);
  expect(task).toHaveBeenCalledOnce();
});
