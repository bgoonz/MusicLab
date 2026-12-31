import { describe, expect, it } from "vitest";
import {
  UNSAVED_KEEP_MS,
  clearUnsavedBuild,
  clearUnsavedRun,
  keepUnsavedBuild,
  loadUnsavedBuilds,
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

const build = (
  page = "/new",
  keptAt = 1_000,
  historyId = "h1",
): UnsavedBuild => ({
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
    historyId,
    source: "credits",
    path: "direct",
    step: "first_pass",
  },
  page,
  keptAt,
});

describe("a finished build whose save failed (E-2)", () => {
  const ids = (owner: string, page: string, now: number, store: MapStore) =>
    loadUnsavedBuilds(owner, page, now, store).map((b) => b.run.historyId);

  it("is kept per account and offered on the page it was built on", () => {
    const store = new MapStore();
    expect(keepUnsavedBuild("uid-1", build(), store)).toBe(true);
    expect(
      loadUnsavedBuilds("uid-1", "/new", 2_000, store)[0]?.result.tool.html,
    ).toBe("<p>tap</p>");
    expect(ids("uid-1", "/t/other/edit", 2_000, store)).toEqual([]);
    expect(ids("uid-2", "/new", 2_000, store)).toEqual([]);
    clearUnsavedBuild("uid-1", null, store);
    expect(store.map.size).toBe(0);
  });

  it("waits beside others, each until it is saved itself", () => {
    const store = new MapStore();
    const now = Date.now();
    keepUnsavedBuild("uid-1", build("/new", now, "a"), store);
    keepUnsavedBuild("uid-1", build("/t/x/edit", now, "b"), store);
    keepUnsavedBuild("uid-1", build("/new", now, "c"), store);
    // Its save failed once more: still one of it.
    keepUnsavedBuild("uid-1", build("/new", now, "a"), store);
    expect(ids("uid-1", "/new", now, store)).toEqual(["c", "a"]);
    clearUnsavedBuild("uid-1", "a", store);
    expect(ids("uid-1", "/new", now, store)).toEqual(["c"]);
    expect(ids("uid-1", "/t/x/edit", now, store)).toEqual(["b"]);
  });

  it("goes when an app saves the same build by its run id, and the others stay", () => {
    const store = new MapStore();
    const now = Date.now();
    const mine = build("/new", now, "a");
    keepUnsavedBuild(
      "uid-1",
      { ...mine, run: { ...mine.run, runId: "r1" } },
      store,
    );
    keepUnsavedBuild("uid-1", build("/new", now, "b"), store);
    clearUnsavedRun("uid-1", "r1", store);
    expect(ids("uid-1", "/new", now, store)).toEqual(["b"]);
  });

  it("reads one kept before there was a list", () => {
    const store = new MapStore();
    store.setItem(
      "practice-lab:unsaved-build:uid-1",
      JSON.stringify(build("/new", 1_000, "old")),
    );
    expect(ids("uid-1", "/new", 2_000, store)).toEqual(["old"]);
  });

  it("is dropped after a week, or when it can't be read", () => {
    const store = new MapStore();
    keepUnsavedBuild("uid-1", build(), store);
    expect(ids("uid-1", "/new", 1_000 + UNSAVED_KEEP_MS + 1, store)).toEqual(
      [],
    );
    expect(store.map.size).toBe(0);
    store.setItem("practice-lab:unsaved-build:uid-1", "{not json");
    expect(ids("uid-1", "/new", 2_000, store)).toEqual([]);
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
    const waited: number[] = [];
    const sleep = async (ms: number) => void waited.push(ms);
    let tries = 0;
    const saved = await saveWithRetry(async () => {
      tries += 1;
      if (tries < 3) throw new Error("offline");
      return "saved";
    }, sleep);
    expect(saved).toBe("saved");
    expect(tries).toBe(3);
    expect(waited).toEqual([1_000, 3_000]);
  });

  it("throws the last failure once the tries run out", async () => {
    let tries = 0;
    await expect(
      saveWithRetry(
        async () => {
          tries += 1;
          throw new Error(`failure ${tries}`);
        },
        async () => {},
      ),
    ).rejects.toThrow("failure 3");
  });
});
