import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLiveCallInProgress } from "../../app/frame/live-dock";
import { loadPageAgain, needsPageLoad, pageLoadSettled } from "./camera-page";

let allowed: boolean;
const reload = vi.fn();

beforeEach(() => {
  allowed = false;
  reload.mockClear();
  const kept = new Map<string, string>();
  vi.stubGlobal("document", {
    featurePolicy: { allowsFeature: () => allowed },
  });
  vi.stubGlobal("location", { reload });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
});
afterEach(() => {
  setLiveCallInProgress(false);
  vi.unstubAllGlobals();
});

it("loads the page once when it came from one that isn't allowed the camera", () => {
  expect(needsPageLoad()).toBe(true);
  loadPageAgain();
  expect(reload).toHaveBeenCalledOnce();
  // Still refused after the load (another reason): never round and round.
  expect(needsPageLoad()).toBe(false);
  // Allowed now; a later visit from another page may load again.
  allowed = true;
  expect(needsPageLoad()).toBe(false);
  pageLoadSettled();
  allowed = false;
  expect(needsPageLoad()).toBe(true);
});

it("never hangs up a call that is going, and leaves browsers that don't say alone", () => {
  setLiveCallInProgress(true);
  expect(needsPageLoad()).toBe(false);
  setLiveCallInProgress(false);
  vi.stubGlobal("document", {});
  expect(needsPageLoad()).toBe(false);
});

it("doesn't load again when it couldn't remember that it did", () => {
  vi.stubGlobal("sessionStorage", undefined);
  expect(needsPageLoad()).toBe(false);
  loadPageAgain();
  expect(reload).not.toHaveBeenCalled();
});
