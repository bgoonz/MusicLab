import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { noteAccountDeleted, sayAccountDeleted } from "./account-deleted";

const kept = new Map<string, string>();
beforeEach(() => {
  vi.useFakeTimers();
  kept.clear();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("is said on home, again if the page starts over at once, and then no more", () => {
  const say = vi.fn();
  sayAccountDeleted(say);
  expect(say).not.toHaveBeenCalled();

  noteAccountDeleted();
  sayAccountDeleted(say);
  sayAccountDeleted(say); // the page started again
  expect(say).toHaveBeenCalledTimes(2);

  vi.runAllTimers();
  sayAccountDeleted(say);
  expect(say).toHaveBeenCalledTimes(2);
});

it("does without storage", () => {
  const blocked = () => {
    throw new DOMException("Access is denied", "SecurityError");
  };
  vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked });
  expect(() => noteAccountDeleted()).not.toThrow();
  expect(() => sayAccountDeleted(() => {})).not.toThrow();
});
