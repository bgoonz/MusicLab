import { describe, expect, it, vi } from "vitest";
import {
  UNSAVED_KEEP_MS,
  clearUnsavedBuild,
  keepUnsavedBuild,
  loadUnsavedBuild,
  saveWithRetry,
  type UnsavedBuild,
} from "./unsaved-build";

class MapStore {
  map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const build = (page = "/new", keptAt = 1_000): UnsavedBuild => ({
  result: {
    tool: {
      manifest: {
        id: "tap-abc",
        version: 1,
        sdkVersion: "0",
        title: "Tap",
        category: "Rhythm",
      },
      html: "<p>tap</p>",
    } as UnsavedBuild["result"]["tool"],
    summary: "Here it is.",
  },
  run: {
    mode: "create",
    label: "Built: tap",
    attempt: 0,
    review: false,
    historyId: "h1",
    source: "credits",
    path: "direct",
    step: "first_pass",
  },
  page,
  keptAt,
});

describe("a finished build whose save failed (E-2)", () => {
  it("is kept per account and offered on the page it was built on", () => {
    const store = new MapStore();
    expect(keepUnsavedBuild("uid-1", build(), store)).toBe(true);
    expect(
      loadUnsavedBuild("uid-1", "/new", 2_000, store)?.result.tool.html,
    ).toBe("<p>tap</p>");
    expect(loadUnsavedBuild("uid-1", "/t/other/edit", 2_000, store)).toBeNull();
    expect(loadUnsavedBuild("uid-2", "/new", 2_000, store)).toBeNull();
    clearUnsavedBuild("uid-1", store);
    expect(loadUnsavedBuild("uid-1", "/new", 2_000, store)).toBeNull();
  });

  it("is dropped after a week, or when it can't be read", () => {
    const store = new MapStore();
    keepUnsavedBuild("uid-1", build(), store);
    expect(
      loadUnsavedBuild("uid-1", "/new", 1_000 + UNSAVED_KEEP_MS + 1, store),
    ).toBeNull();
    expect(store.map.size).toBe(0);
    store.setItem("practice-lab:unsaved-build:uid-1", "{not json");
    expect(loadUnsavedBuild("uid-1", "/new", 2_000, store)).toBeNull();
    expect(store.map.size).toBe(0);
  });

  it("says so when the device refuses to keep it", () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    };
    expect(keepUnsavedBuild("uid-1", build(), full)).toBe(false);
    expect(keepUnsavedBuild("uid-1", build(), null)).toBe(false);
  });
});

describe("saveWithRetry (E-2)", () => {
  it("tries a failing save again after each wait, and returns the first success", async () => {
    const sleep = vi.fn(async () => {});
    let tries = 0;
    const saved = await saveWithRetry(
      async () => {
        tries += 1;
        if (tries < 3) throw new Error("offline");
        return "saved";
      },
      [1_000, 3_000],
      sleep,
    );
    expect(saved).toBe("saved");
    expect(tries).toBe(3);
    expect(sleep.mock.calls).toEqual([[1_000], [3_000]]);
  });

  it("throws the last failure once the tries run out", async () => {
    let tries = 0;
    await expect(
      saveWithRetry(
        async () => {
          tries += 1;
          throw new Error(`failure ${tries}`);
        },
        [1, 1],
        async () => {},
      ),
    ).rejects.toThrow("failure 3");
  });
});
