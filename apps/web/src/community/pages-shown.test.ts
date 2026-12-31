import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepPagesShown, pagesShown } from "./pages-shown";

let entry: unknown = null;
beforeEach(() => {
  entry = { key: "abc", idx: 2, usr: null };
  vi.stubGlobal("window", {
    history: {
      get state() {
        return entry;
      },
      replaceState: (state: unknown) => void (entry = state),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("keeps how many pages were shown with the visit, beside what the router keeps there", () => {
  expect(pagesShown()).toBe(1);
  keepPagesShown(4);
  expect(pagesShown()).toBe(4);
  expect(entry).toMatchObject({ key: "abc", idx: 2 });
  // A new search: the router replaces the entry, and the list starts again.
  entry = { key: "def", idx: 2, usr: null };
  expect(pagesShown()).toBe(1);
});
