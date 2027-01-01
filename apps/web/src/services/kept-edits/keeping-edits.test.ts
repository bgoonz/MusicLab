import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { parseUserSettings } from "@practice-lab/protocol";
import { keepingEdits, sendAgain } from "./keeping-edits";
import { routineEditsKey } from "./kept-edits-key";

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

it("a backup, read from the server, has the edit that waits here", async () => {
  const kept = new Map([
    [
      routineEditsKey("u"),
      JSON.stringify({
        r1: {
          opened: { title: "Old", drills: [] },
          edited: { title: "New", drills: [] },
        },
      }),
    ],
  ]);
  vi.stubGlobal("navigator", { onLine: false });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: () => {},
    removeItem: () => {},
  });
  const stores = {
    routines: { list: async () => [{ id: "r1", title: "Old", drills: [] }] },
    lessons: { list: async () => [] },
    settings: { load: async () => parseUserSettings({}) },
  };
  const storage = {
    repositories: () => ({ ...stores, fromServer: () => stores }),
  } as unknown as Parameters<typeof keepingEdits>[0];
  const server = keepingEdits(storage).repositories("u").fromServer!();
  expect(await server.routines.list()).toMatchObject([{ title: "New" }]);
});
