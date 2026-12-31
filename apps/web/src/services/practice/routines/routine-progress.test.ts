import { describe, expect, it } from "vitest";
import {
  PROGRESS_MAX_AGE_MS,
  clearRoutineProgress,
  loadRoutineProgress,
  moveRoutineProgress,
  proofTokenOf,
  saveRoutineProgress,
  type RoutineProgress,
} from "./routine-progress";

class MemoryStorage implements Storage {
  data = new Map<string, string>();
  full = false;
  blocked = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    if (this.blocked) throw new DOMException("blocked", "SecurityError");
    return this.data.get(key) ?? null;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.full) throw new DOMException("full", "QuotaExceededError");
    this.data.set(key, value);
  }
}

const routine = { id: "r1", drills: [{ id: "a" }, { id: "b" }, { id: "c" }] };
const NOW = 1_800_000_000_000;
const progress = (over: Partial<RoutineProgress> = {}): RoutineProgress => ({
  v: 1,
  routineId: "r1",
  drillIds: ["a", "b", "c"],
  index: 1,
  seconds: [300, 42, 0],
  results: { a: { summary: "9 of 10", attempts: 10, correct: 9 } },
  skipped: [],
  phase: "practice",
  pickUp: "",
  startedAt: NOW - 400_000,
  savedAt: NOW - 1000,
  ...over,
});

it("a start token is used again only while a code can still be signed with it", () => {
  const HOUR = 3_600_000;
  const store = new MemoryStorage();
  const kept = (over: Partial<RoutineProgress>) => {
    saveRoutineProgress("me", progress({ proofToken: "tok", ...over }), store);
    return proofTokenOf(loadRoutineProgress("me", routine, NOW, store)!, NOW);
  };
  const at = NOW - 2 * HOUR;
  expect(kept({ proofTokenAt: at })).toEqual({ token: "tok", at });
  // Opened in the morning, picked up again in the evening.
  expect(kept({ proofTokenAt: NOW - 12.5 * HOUR })).toBeUndefined();
  // Kept by an older version: the time the practice started stands in.
  expect(kept({ startedAt: NOW - 12.5 * HOUR })).toBeUndefined();
  expect(kept({ startedAt: at })).toEqual({ token: "tok", at });
});

describe("routine progress (D-3: an interrupted routine picks up again)", () => {
  it("a refresh gets back the drill, the time and the results", () => {
    const store = new MemoryStorage();
    expect(saveRoutineProgress("me", progress(), store)).toBe(true);
    const back = loadRoutineProgress("me", routine, NOW, store);
    expect(back).toMatchObject({
      index: 1,
      seconds: [300, 42, 0],
      results: { a: { correct: 9 } },
      phase: "practice",
    });
  });

  it("a refresh keeps when practice last counted, and which note was the page's own", () => {
    const store = new MemoryStorage();
    const kept = { suggested: "Skipped: Scales.", practicedUntil: NOW - 5000 };
    saveRoutineProgress("me", progress(kept), store);
    expect(loadRoutineProgress("me", routine, NOW, store)).toMatchObject(kept);
  });

  it("a full store (quota error) or a blocked one never throws", () => {
    const store = new MemoryStorage();
    store.full = true;
    expect(saveRoutineProgress("me", progress(), store)).toBe(false);
    store.blocked = true;
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
    expect(() => clearRoutineProgress("me", "r1", store)).not.toThrow();
    expect(saveRoutineProgress("me", progress(), undefined)).toBe(false);
  });

  it("another account on the same device doesn't get it", () => {
    const store = new MemoryStorage();
    saveRoutineProgress("me", progress(), store);
    expect(loadRoutineProgress("someone-else", routine, NOW, store)).toBeNull();
  });

  it("a routine whose drills changed since starts fresh", () => {
    const store = new MemoryStorage();
    saveRoutineProgress("me", progress(), store);
    expect(
      loadRoutineProgress(
        "me",
        { id: "r1", drills: [{ id: "a" }, { id: "c" }, { id: "b" }] },
        NOW,
        store,
      ),
    ).toBeNull();
  });

  it("an old copy, an empty one, or a garbled one is ignored", () => {
    const store = new MemoryStorage();
    saveRoutineProgress(
      "me",
      progress({ savedAt: NOW - PROGRESS_MAX_AGE_MS - 1 }),
      store,
    );
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
    saveRoutineProgress(
      "me",
      progress({ seconds: [0, 0.4, 0], index: 0 }),
      store,
    );
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
    store.setItem("practice-lab:routine-progress:me:r1", "{not json");
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
    saveRoutineProgress("me", progress({ index: 7 }), store);
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
  });

  it("keeps the session's id, so saving again after a reload replaces it instead of adding another", () => {
    const store = new MemoryStorage();
    saveRoutineProgress(
      "me",
      progress({ phase: "recap", sessionId: "session-abc" }),
      store,
    );
    expect(loadRoutineProgress("me", routine, NOW, store)?.sessionId).toBe(
      "session-abc",
    );
    // A copy kept before this has none: the page gives it one.
    saveRoutineProgress("me", progress({ phase: "recap" }), store);
    expect(
      loadRoutineProgress("me", routine, NOW, store)?.sessionId,
    ).toBeUndefined();
  });

  it("keeps a recap that didn't reach the teacher: the choice to send, when it ended, and the code", () => {
    const store = new MemoryStorage();
    const unsent = {
      sendToTeacher: true,
      unsentEndedAt: NOW - 1000,
      proof: { code: "signed", seconds: 60, scores: 1 },
    };
    saveRoutineProgress("me", progress({ phase: "recap", ...unsent }), store);
    expect(loadRoutineProgress("me", routine, NOW, store)).toMatchObject(
      unsent,
    );
    saveRoutineProgress(
      "me",
      progress({ phase: "recap", proof: { code: 1 } as never }),
      store,
    );
    const plain = loadRoutineProgress("me", routine, NOW, store);
    expect(plain).not.toHaveProperty("proof");
    expect(plain).not.toHaveProperty("sendToTeacher");
  });

  it("the recap comes back even with no time counted, and Clear forgets it", () => {
    const store = new MemoryStorage();
    saveRoutineProgress(
      "me",
      progress({
        phase: "recap",
        seconds: [0, 0, 0],
        pickUp: "bar 12",
        skipped: ["b", "gone"],
      }),
      store,
    );
    const back = loadRoutineProgress("me", routine, NOW, store);
    expect(back).toMatchObject({
      phase: "recap",
      pickUp: "bar 12",
      skipped: ["b"],
    });
    clearRoutineProgress("me", "r1", store);
    expect(loadRoutineProgress("me", routine, NOW, store)).toBeNull();
  });
});

it("a routine left halfway before signing in goes on in the account, not over the account's own", () => {
  const store = new MemoryStorage();
  const at = (owner: string) => loadRoutineProgress(owner, routine, NOW, store);
  saveRoutineProgress("guest", progress(), store);
  moveRoutineProgress("guest", "me", "r1", store);
  expect(at("me")?.seconds).toEqual([300, 42, 0]);
  expect(at("guest")).toBeNull();
  // Left halfway on this device again, signed out; the account's stays as it is.
  saveRoutineProgress("guest", progress({ seconds: [5, 0, 0] }), store);
  moveRoutineProgress("guest", "me", "r1", store);
  expect(at("me")?.seconds).toEqual([300, 42, 0]);
});
