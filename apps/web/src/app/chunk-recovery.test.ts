import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEAVING_MS,
  RECONNECT_MS,
  RELOADED_KEY,
  RETRY_SAME_BUILD_MS,
  StaleChunkError,
  isChunkLoadError,
  isLeaving,
  isReloading,
  isStuck,
  loadChunk,
  onPreloadError,
  onRecoveryChange,
  recoverFromStaleChunk,
  reopenOnceOnline,
  setRecoveryEnv,
  warmChunk,
  watchForLeaving,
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

describe("leaving the page", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** A window, with the Navigation API only where the browser has it. */
  function fakeWindow({ navigation = false } = {}) {
    const win = Object.assign(
      new EventTarget(),
      navigation ? { navigation: new EventTarget() } : {},
    ) as EventTarget & { navigation?: EventTarget };
    watchForLeaving(win);
    return {
      send: (type: string, init: object = {}) =>
        void win.dispatchEvent(Object.assign(new Event(type), init)),
      navigate: (sameDocument: boolean) =>
        void win.navigation!.dispatchEvent(
          Object.assign(new Event("navigate"), {
            destination: { sameDocument },
          }),
        ),
    };
  }

  it("doesn't reload for downloads given up because the page is being left", () => {
    const tab = fakeTab();
    const win = fakeWindow();
    win.send("beforeunload");
    expect(recoverFromStaleChunk()).toBe(false);
    vi.advanceTimersByTime(LEAVING_MS - 1);
    expect(recoverFromStaleChunk()).toBe(false);
    win.send("pagehide");
    vi.advanceTimersByTime(LEAVING_MS - 1);
    expect(tab.reloads).toBe(0);
    expect(tab.storage.has(RELOADED_KEY)).toBe(false);
    expect(isStuck()).toBe(false);
  });

  it("notices the leave on an iPhone, which sends navigate but no beforeunload", () => {
    const tab = fakeTab();
    fakeWindow({ navigation: true }).navigate(false);
    expect(recoverFromStaleChunk()).toBe(false);
    expect(tab.reloads).toBe(0);
  });

  it("still reloads for a missing chunk after the router's own page change", () => {
    const tab = fakeTab();
    fakeWindow({ navigation: true }).navigate(true);
    expect(isLeaving()).toBe(false);
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(1);
  });

  it("recovers as usual once a cancelled leave (or a download) is over", () => {
    const tab = fakeTab();
    fakeWindow().send("beforeunload");
    vi.advanceTimersByTime(LEAVING_MS + 1);
    expect(isLeaving()).toBe(false);
    expect(isStuck()).toBe(false);
    expect(recoverFromStaleChunk()).toBe(true);
    expect(tab.reloads).toBe(1);
  });

  it("offers Reload when a chunk went missing during a leave that came to nothing", () => {
    const tab = fakeTab();
    fakeWindow().send("beforeunload");
    recoverFromStaleChunk();
    const changes = vi.fn();
    const stop = onRecoveryChange(changes);
    vi.advanceTimersByTime(LEAVING_MS + 1);
    expect(isStuck()).toBe(true);
    expect(changes).toHaveBeenCalledTimes(1);
    // Never by itself: a slow page may still be on its way. The automatic reload isn't used up.
    expect(tab.reloads).toBe(0);
    expect(recoverFromStaleChunk()).toBe(true);
    stop();
  });

  it("counts from the last sign of leaving", () => {
    fakeTab();
    const win = fakeWindow();
    win.send("beforeunload");
    vi.advanceTimersByTime(LEAVING_MS - 100);
    win.send("beforeunload");
    vi.advanceTimersByTime(LEAVING_MS - 100);
    expect(isLeaving()).toBe(true);
  });

  it("reloads a page restored by Back if it lost code while it was being left", () => {
    const tab = fakeTab();
    const win = fakeWindow();
    win.send("beforeunload");
    recoverFromStaleChunk();
    win.send("pagehide", { persisted: true });
    win.send("pageshow", { persisted: true });
    expect(tab.reloads).toBe(1);
  });

  it("leaves a whole page restored by Back alone, with recovery on", () => {
    const tab = fakeTab();
    const win = fakeWindow();
    win.send("pagehide", { persisted: true });
    win.send("pageshow", { persisted: true });
    expect(tab.reloads).toBe(0);
    expect(recoverFromStaleChunk()).toBe(true);
  });

  it("isn't fooled by the page's first pageshow, which a leave can set off", () => {
    const tab = fakeTab();
    const win = fakeWindow();
    win.send("beforeunload");
    win.send("pageshow", { persisted: false });
    expect(recoverFromStaleChunk()).toBe(false);
    expect(tab.reloads).toBe(0);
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

describe("with no network", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function offlineTab() {
    const tab = fakeTab();
    const net = { online: false, answers: false, inCall: false };
    setRecoveryEnv({
      ...tab.env,
      online: () => net.online,
      reachable: async () => net.answers,
      inCall: () => net.inCall,
    });
    return { tab, net };
  }
  const wait = () => vi.advanceTimersByTimeAsync(RECONNECT_MS);

  it("never reloads, and doesn't say the app was updated", async () => {
    const { tab } = offlineTab();
    onPreloadError();
    await expect(
      loadChunk(
        () => Promise.reject(chromeError),
        () => "page",
      ),
    ).rejects.toBeInstanceOf(StaleChunkError);
    expect(tab.reloads).toBe(0);
    expect(isStuck()).toBe(false);
  });

  it("reopens the page once the site answers, not just when the device says it's online", async () => {
    const { tab, net } = offlineTab();
    const stop = reopenOnceOnline();
    await wait();
    net.online = true;
    await wait();
    expect(tab.reloads).toBe(0);
    net.answers = true;
    await wait();
    await wait();
    expect(tab.reloads).toBe(1);
    stop();
  });

  it("reopens it again after a second outage, soon after the first", async () => {
    const { tab, net } = offlineTab();
    tab.storage.set(
      RELOADED_KEY,
      JSON.stringify({ build: tab.build, at: tab.time }),
    );
    net.online = net.answers = true;
    const stop = reopenOnceOnline();
    await wait();
    expect(tab.reloads).toBe(1);
    stop();
  });

  it("leaves a page the person went to meanwhile alone, and a live lesson", async () => {
    const { tab, net } = offlineTab();
    const stop = reopenOnceOnline();
    net.online = net.answers = net.inCall = true;
    await wait();
    expect(tab.reloads).toBe(0);
    net.inCall = false;
    stop();
    await wait();
    expect(tab.reloads).toBe(0);
  });
});

describe("warmChunk", () => {
  /** As Vite does: the window hears of it first, then the import fails. */
  const failingImport = async () => {
    onPreloadError();
    throw chromeError;
  };

  it("never reloads the page for code nobody asked for", async () => {
    const tab = fakeTab();
    await warmChunk(failingImport);
    expect(tab.reloads).toBe(0);
    expect(isStuck()).toBe(false);
  });

  it("leaves a page that is opened to recover, even meanwhile", async () => {
    const tab = fakeTab();
    let finish = () => {};
    const warm = warmChunk(() => new Promise<void>((done) => (finish = done)));
    await expect(loadChunk(failingImport, () => "page")).rejects.toBeInstanceOf(
      StaleChunkError,
    );
    expect(tab.reloads).toBe(1);
    finish();
    await warm;
    setRecoveryEnv(tab.env);
    tab.time += RETRY_SAME_BUILD_MS;
    onPreloadError();
    expect(tab.reloads).toBe(2);
  });
});
