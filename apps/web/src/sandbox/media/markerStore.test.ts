import { applyMarkerControl, type Marker } from "@practice-lab/protocol";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadMarkers, sameMarkers, updateMarkers } from "./markerStore";

const KEY = "youtube:M7lc1UVf-VE";
let full = false;
beforeEach(() => {
  full = false;
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem(key: string, value: string) {
      if (full) throw new DOMException("full", "QuotaExceededError");
      saved.set(key, value);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const add = (id: string, time: number) => (current: readonly Marker[]) =>
  applyMarkerControl(current, {
    action: "marker-add",
    marker: { id, time, name: id },
  });
const ids = (list: readonly Marker[]) => list.map(({ id }) => id);

it("two players of one video keep each other's markers", () => {
  // The lesson's player read the markers first; the playlist's player then adds one.
  const lesson = loadMarkers(KEY);
  updateMarkers(KEY, add("solo", 40));
  expect(lesson).toEqual([]);
  expect(ids(updateMarkers(KEY, add("intro", 5)))).toEqual(["intro", "solo"]);
  expect(ids(loadMarkers(KEY))).toEqual(["intro", "solo"]);
});

it("markers still work on this page when storage is full", () => {
  full = true;
  updateMarkers("youtube:dQw4w9WgXcQ", add("a", 1));
  expect(ids(updateMarkers("youtube:dQw4w9WgXcQ", add("b", 2)))).toEqual([
    "a",
    "b",
  ]);
});

it("knows the same markers in a new list", () => {
  const list = [{ id: "a", time: 1, name: "A" }];
  expect(sameMarkers(list, [{ ...list[0]! }])).toBe(true);
  expect(sameMarkers(list, [{ ...list[0]!, name: "B" }])).toBe(false);
  expect(sameMarkers(list, [])).toBe(false);
});
