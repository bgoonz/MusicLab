import { describe, expect, it, vi } from "vitest";
import {
  KEEP_SCORE_PENDING,
  bringPendingSetup,
  isScoredResult,
  session,
} from "./keep-score";

describe("keep your score", () => {
  it("counts answers, reps and measurements as a score, but not a summary alone", () => {
    expect(isScoredResult({ attempts: 5, correct: 4 })).toBe(true);
    expect(isScoredResult({ reps: 3 })).toBe(true);
    expect(isScoredResult({ measurements: { "top BPM": 112 } })).toBe(true);
    expect(isScoredResult({ summary: "Ready" })).toBe(false);
    expect(isScoredResult({ attempts: 0, reps: 0, measurements: {} })).toBe(
      false,
    );
  });
});

it("a chord looked up or a page printed is no score to keep", () => {
  const looked = { reps: 1, measurements: { chords: 1 } };
  expect(isScoredResult(looked, "theory-calculator")).toBe(false);
  expect(isScoredResult(looked, "staff-paper")).toBe(false);
  expect(isScoredResult(looked, "standard-metronome")).toBe(true);
});

describe("signing in to keep a score made in a saved setup", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
  const records = (...ids: string[]) => {
    const all = new Map(ids.map((id) => [id, { id }]));
    return {
      all,
      get: async (id: string) => all.get(id) ?? null,
      save: vi.fn(async (r: { id: string }) => void all.set(r.id, r)),
      remove: async (id: string) => void all.delete(id),
    };
  };
  const saves = (entries: Record<string, unknown>) => {
    const all = new Map(Object.entries(entries));
    return {
      all,
      load: async (id: string) => all.get(id) ?? null,
      save: async (id: string, data: unknown) => void all.set(id, data),
      clear: async (id: string) => void all.delete(id),
      list: async () => [...all].map(([toolId, data]) => ({ toolId, data })),
    };
  };
  const signedIn = () => {
    const device = {
      setups: records("a", "b"),
      progress: saves({ "setup:a": { best: 9 }, "setup:b": { best: 1 } }),
    };
    const account = { setups: records(), progress: saves({}) };
    const services = { user: { id: "u", isGuest: false }, device, ...account };
    return { device, account, services: services as never };
  };

  it("moves that setup with its state, and no other", async () => {
    const { device, account, services } = signedIn();
    session.set(KEEP_SCORE_PENDING, "setup:a");
    await bringPendingSetup(services, "a");
    expect([...account.setups.all.keys()]).toEqual(["a"]);
    expect(account.progress.all.get("setup:a")).toEqual({ best: 9 });
    expect([...device.setups.all.keys()]).toEqual(["b"]);
    expect(session.get(KEEP_SCORE_PENDING)).toBeNull();
  });

  it("does nothing unless its score was asked for, and can be tried again after a failure", async () => {
    const { device, account, services } = signedIn();
    await bringPendingSetup(services, "a");
    expect(account.setups.all.size).toBe(0);
    session.set(KEEP_SCORE_PENDING, "setup:a");
    account.setups.save.mockRejectedValueOnce(new Error("offline"));
    await expect(bringPendingSetup(services, "a")).rejects.toThrow("offline");
    expect(device.setups.all.has("a")).toBe(true);
    await bringPendingSetup(services, "a");
    expect(account.setups.all.has("a")).toBe(true);
  });
});
