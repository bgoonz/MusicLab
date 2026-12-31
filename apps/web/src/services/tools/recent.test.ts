import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetOpened,
  openCounts,
  recentTools,
  rememberOpened,
  restoreOpened,
} from "./recent";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value);
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
});

afterEach(() => store.clear());

describe("open counts", () => {
  it("counts each visit, and a second call in the same second does not", () => {
    rememberOpened("ada", "/t/metronome", "Metronome", 1_000);
    rememberOpened("ada", "/t/metronome", "Metronome", 1_200);
    rememberOpened("ada", "/t/metronome", "Metronome", 1_600);
    expect(openCounts("ada").get("/t/metronome")).toBe(2);
  });

  it("counts a tool you had already opened once, then adds the new visit", () => {
    rememberOpened("bea", "/t/scales", "Scales", 1_000);
    store.delete("practice-lab:opens:bea");
    rememberOpened("bea", "/t/scales", "Scales", 5_000);
    expect(openCounts("bea").get("/t/scales")).toBe(2);
  });

  it("drops the count when the tool is forgotten", () => {
    rememberOpened("cy", "/t/scales", "Scales", 1_000);
    forgetOpened("cy", "/t/scales");
    expect(openCounts("cy").has("/t/scales")).toBe(false);
  });

  it("Undo of a deletion puts a tool back in its place, with its count", () => {
    rememberOpened("eve", "/t/drone", "Drone", 1_000);
    rememberOpened("eve", "/t/scales", "Scales", 2_000);
    rememberOpened("eve", "/t/scales", "Scales", 3_000);
    rememberOpened("eve", "/t/looper", "Looper", 4_000);
    const before = recentTools("eve");
    const forgotten = forgetOpened("eve", "/t/scales");
    expect(recentTools("eve")).toHaveLength(2);
    restoreOpened("eve", "/t/scales", forgotten);
    expect(recentTools("eve")).toEqual(before);
    expect(openCounts("eve").get("/t/scales")).toBe(2);
  });
});

it("forgetting a deleted tool never throws where storage is full or blocked", () => {
  const blocked = () => {
    throw new DOMException("Access is denied", "SecurityError");
  };
  vi.stubGlobal("localStorage", {
    getItem: blocked,
    setItem: blocked,
    removeItem: blocked,
  });
  expect(() => forgetOpened("dee", "/t/scales")).not.toThrow();
});
