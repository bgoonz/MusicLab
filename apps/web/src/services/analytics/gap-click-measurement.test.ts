import { expect, it, vi } from "vitest";
import { createGapClickMeasurement } from "./gap-click-measurement";

const landing = "/practice/metronome-with-silent-bars";

it("deduplicates each milestone across restarts and reloads in the landing tab", () => {
  const values = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  });
  const send = vi.fn();
  const report = createGapClickMeasurement(landing, storage, send);
  report(0);
  report(0);
  const reloaded = createGapClickMeasurement(`${landing}/`, storage, send);
  reloaded(1);
  reloaded(1);
  report(1);

  const params = {
    exercise_slug: "metronome-with-silent-bars",
    page_location: `https://practicelabmusic.com${landing}`,
  };
  expect(send.mock.calls).toEqual([
    ["practice_start", params],
    ["practice_activated", params],
  ]);
  expect([...values.values()]).toEqual(["2"]);
});

it("skips internal arrivals and falls back to in-memory deduplication if storage is blocked", () => {
  const storage = () => {
    throw new Error("Storage blocked");
  };
  const send = vi.fn();
  createGapClickMeasurement("/templates", storage, send)(1);
  expect(send).not.toHaveBeenCalled();

  const report = createGapClickMeasurement(landing, storage, send);
  report(1); // A batched result can be the first one the host receives.
  report(0);
  report(1);
  expect(send.mock.calls.map(([name]) => name)).toEqual([
    "practice_start",
    "practice_activated",
  ]);
});
