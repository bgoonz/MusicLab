import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RELOADED_KEY,
  RETRY_SAME_BUILD_MS,
  StaleChunkError,
  isChunkLoadError,
  isReloading,
  isStuck,
  loadChunk,
  onRecoveryChange,
  recoverFromStaleChunk,
  setRecoveryEnv,
  type RecoveryEnv,
} from "./chunk-recovery";
import { lazyRoute } from "./lazy-route";

/** A fake browser tab: sessionStorage survives "reloads", the in-memory state doesn't. */
interface FakeTab {
  build: string;
  time: number;
  reloads: number;
  storage: Map<string, string>;
  env: RecoveryEnv;
  reloaded(nextBuild?: string): void;
}

function fakeTab(build = "https://x/assets/index-AAA.js"): FakeTab {
  const storage = new Map<string, string>();
  const tab: FakeTab = {
    build,
    time: 1_000_000,
    reloads: 0,
    storage,
    env: {
      build: () => tab.build,
      now: () => tab.time,
      read: (key) => storage.get(key) ?? null,
      write: (key, value) => void storage.set(key, value),
      reload: () => void tab.reloads++,
    },
    /** The reload finished: same storage, fresh page. */
    reloaded(nextBuild = tab.build) {
      tab.build = nextBuild;
      setRecoveryEnv(tab.env);
    },
  };
  setRecoveryEnv(tab.env);
  return tab;
}

const chromeError = new TypeError(
  "Failed to fetch dynamically imported module: https://practicelabmusic.com/assets/WorkshopPage-abc.js",
);

afterEach(() => setRecoveryEnv(null));

describe("isChunkLoadError", () => {
  it("recognises each browser's wording and Vite's CSS preload", () => {
    expect(isChunkLoadError(chromeError)).toBe(true);
    expect(
      isChunkLoadError(
        new TypeError(
          "error loading dynamically imported module: https://x/a.js",
        ),
      ),
    ).toBe(true);
    expect(
      isChunkLoadError(new TypeError("Importing a module script failed.")),
    ).toBe(true);
    expect(
      isChunkLoadError(
        new Error(
          "Unable to preload CSS for https://x/assets/WorkshopPage-abc.css",
        ),
      ),
    ).toBe(true);
    expect(isChunkLoadError(new StaleChunkError())).toBe(true);
    expect(
      isChunkLoadError(
        Object.assign(new Error("x"), { name: "ChunkLoadError" }),
      ),
    ).toBe(true);
  });

  it("leaves other errors alone", () => {
    expect(
      isChunkLoadError(
        new TypeError("Cannot read properties of undefined (reading 'map')"),
      ),
    ).toBe(false);
    expect(isChunkLoadError(new Error("Failed to fetch"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(
      isChunkLoadError("Failed to fetch dynamically imported module"),
    ).toBe(false);
  });
});

describe("recoverFromStaleChunk", () => {
  it("reloads once, and not twice from the same page", () => {
    const tab = fakeTab();
    expect(recoverFromStaleChunk()).toBe(true);
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(1);
    expect(isReloading()).toBe(true);
    expect(JSON.parse(tab.storage.get(RELOADED_KEY)!)).toEqual({
      build: tab.build,
      at: tab.time,
    });
  });

  it("doesn't loop when the reload brings back the same build (a real outage)", () => {
    const tab = fakeTab();
    recoverFromStaleChunk();
    tab.reloaded();
    tab.time += 5_000;
    const changes = vi.fn();
    const stop = onRecoveryChange(changes);
    expect(recoverFromStaleChunk()).toBe(false);
    expect(tab.reloads).toBe(1);
    expect(isStuck()).toBe(true);
    expect(changes).toHaveBeenCalledTimes(1);
    stop();
  });

  it("doesn't reload during a live lesson, and offers Reload instead", () => {
    const tab = fakeTab();
    let inCall = true;
    setRecoveryEnv({ ...tab.env, inCall: () => inCall });
    expect(recoverFromStaleChunk()).toBe(false);
    expect(tab.reloads).toBe(0);
    expect(isStuck()).toBe(true);
    // The lesson ended: the next missing chunk reloads as usual (no reload was used up).
    inCall = false;
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(1);
  });

  it("recovers again after the next deploy, even within seconds (the 18:16 and 18:22 deploys)", () => {
    const tab = fakeTab("https://x/assets/index-AAA.js");
    recoverFromStaleChunk();
    tab.reloaded("https://x/assets/index-BBB.js");
    tab.time += 3_000;
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(2);
  });

  it("lets the same build try again after a while", () => {
    const tab = fakeTab();
    recoverFromStaleChunk();
    tab.reloaded();
    tab.time += RETRY_SAME_BUILD_MS + 1;
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(2);
  });

  it("ignores the old app's bare timestamp", () => {
    const tab = fakeTab();
    tab.storage.set(RELOADED_KEY, String(tab.time - 1_000));
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(1);
  });
});

describe("loadChunk", () => {
  beforeEach(() => void fakeTab());

  it("returns the picked export", async () => {
    await expect(
      loadChunk(
        async () => ({ Page: "page" }),
        (m) => m.Page,
      ),
    ).resolves.toBe("page");
  });

  it("turns a missing chunk into StaleChunkError and starts the reload", async () => {
    await expect(
      loadChunk(
        () => Promise.reject(chromeError),
        (m: { Page: string }) => m.Page,
      ),
    ).rejects.toBeInstanceOf(StaleChunkError);
    expect(isReloading()).toBe(true);
  });

  it("treats an empty module (a cancelled vite:preloadError) as a missing chunk", async () => {
    await expect(
      loadChunk(
        async () => undefined as unknown as { Page: string },
        (m) => m.Page,
      ),
    ).rejects.toBeInstanceOf(StaleChunkError);
    expect(isReloading()).toBe(true);
  });

  it("passes other errors through without reloading", async () => {
    const bug = new Error("top-level code threw");
    await expect(
      loadChunk(
        () => Promise.reject(bug),
        (m: { Page: string }) => m.Page,
      ),
    ).rejects.toBe(bug);
    expect(isReloading()).toBe(false);
  });
});

describe("lazyRoute", () => {
  it("preloads a page and picks its export", async () => {
    fakeTab();
    const Page = () => null;
    const route = lazyRoute(
      async () => ({ Page }),
      (m) => m.Page,
    );
    await expect(route.preload()).resolves.toBeUndefined();
  });

  it("reloads on a missing chunk, and tries the chunk again on the next attempt", async () => {
    const tab = fakeTab();
    const Page = () => null;
    const load = vi
      .fn<() => Promise<{ Page: typeof Page }>>()
      .mockRejectedValueOnce(chromeError)
      .mockResolvedValueOnce({ Page });
    const route = lazyRoute(load, (m) => m.Page);
    await expect(route.preload()).rejects.toBeInstanceOf(StaleChunkError);
    expect(tab.reloads).toBe(1);
    await expect(route.preload()).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("treats an empty module as a missing chunk, not as a crash", async () => {
    const tab = fakeTab();
    const route = lazyRoute(
      async () => undefined as unknown as { Page: () => null },
      (m) => m.Page,
    );
    await expect(route.preload()).rejects.toBeInstanceOf(StaleChunkError);
    expect(tab.reloads).toBe(1);
  });
});
