import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  imported: vi.fn(),
  coreImported: vi.fn(),
  initializeApp: vi.fn((): object => ({})),
  initializeAuth: vi.fn(() => ({})),
  initializeFirestore: vi.fn((): object => ({})),
  persistentLocalCache: vi.fn(() => ({})),
  persistentMultipleTabManager: vi.fn(() => ({ tabs: "multiple" })),
  persistentSingleTabManager: vi.fn(() => ({ tabs: "single" })),
  clearIndexedDbPersistence: vi.fn(async (_db: object) => {}),
  waitForPendingWrites: vi.fn(async (_db: object) => {}),
}));

vi.mock("firebase/app", () => {
  sdk.coreImported();
  return { initializeApp: sdk.initializeApp };
});
vi.mock("firebase/auth", () => ({
  initializeAuth: sdk.initializeAuth,
  onAuthStateChanged: vi.fn(),
  browserLocalPersistence: {},
  browserSessionPersistence: {},
  browserPopupRedirectResolver: class {},
  indexedDBLocalPersistence: {},
}));
vi.mock("firebase/analytics", () => ({
  initializeAnalytics: () => ({}),
  isSupported: async () => true,
  logEvent: vi.fn(),
}));
vi.mock("firebase/firestore", () => {
  sdk.imported();
  return {
    initializeFirestore: sdk.initializeFirestore,
    persistentLocalCache: sdk.persistentLocalCache,
    persistentMultipleTabManager: sdk.persistentMultipleTabManager,
    persistentSingleTabManager: sdk.persistentSingleTabManager,
    clearIndexedDbPersistence: sdk.clearIndexedDbPersistence,
    waitForPendingWrites: sdk.waitForPendingWrites,
  };
});

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("Firebase startup", () => {
  it("loads Firebase's core with the first service that is needed, and once", async () => {
    const { connectFirebase } = await import("./firebase");
    const platform = connectFirebase({ projectId: "test" });
    await new Promise((resolve) => setTimeout(resolve));
    expect(sdk.coreImported).not.toHaveBeenCalled();

    await Promise.all([platform.loadAuth(), platform.loadDb()]);
    expect(sdk.initializeApp).toHaveBeenCalledExactlyOnceWith({
      projectId: "test",
    });
  });

  it("starts the core again after it failed", async () => {
    sdk.initializeApp.mockImplementationOnce(() => {
      throw new Error("offline");
    });
    const { connectFirebase } = await import("./firebase");
    const platform = connectFirebase({});
    await expect(platform.loadAuth()).rejects.toThrow("offline");
    await expect(platform.loadAuth()).resolves.toBeDefined();
  });

  it("starts Auth only when asked, once, without Firestore", async () => {
    const { connectFirebase } = await import("./firebase");
    const platform = connectFirebase({});
    expect(sdk.initializeAuth).not.toHaveBeenCalled();

    const first = platform.loadAuth();
    expect(platform.loadAuth()).toBe(first);
    await first;
    expect(sdk.initializeAuth).toHaveBeenCalledOnce();
    expect(sdk.imported).not.toHaveBeenCalled();
  });

  it("shares one database across concurrent callers", async () => {
    const { connectFirebase } = await import("./firebase");
    const platform = connectFirebase({});
    expect(sdk.imported).not.toHaveBeenCalled();

    const initial = platform.loadDb();
    expect(platform.loadDb()).toBe(initial);
    const db = await initial;

    expect(await platform.loadDb()).toBe(db);
    expect(sdk.initializeFirestore).toHaveBeenCalledExactlyOnceWith(
      await platform.loadApp(),
      {
        ignoreUndefinedProperties: true,
        localCache: sdk.persistentLocalCache.mock.results[0]?.value,
      },
    );
    expect(sdk.persistentMultipleTabManager).toHaveBeenCalledOnce();
  });

  it("allows another request after a database initialization failure", async () => {
    sdk.initializeFirestore.mockImplementationOnce(() => {
      throw new Error("Firestore unavailable");
    });
    const { connectFirebase } = await import("./firebase");
    const platform = connectFirebase({});

    await expect(platform.loadDb()).rejects.toThrow("Firestore unavailable");
    await expect(platform.loadDb()).resolves.toBeDefined();
    expect(sdk.initializeFirestore).toHaveBeenCalledTimes(2);
  });

  it("uses the emulators only on a page served from this computer", async () => {
    vi.stubEnv("VITE_FIREBASE_EMULATORS", "127.0.0.1");
    const { emulatorHost } = await import("./firebase");
    vi.stubGlobal("location", { hostname: "practicelabmusic.com" });
    expect(emulatorHost()).toBeNull();
    vi.stubGlobal("location", { hostname: "localhost" });
    expect(emulatorHost()).toBe("127.0.0.1");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    expect(emulatorHost()).toBeNull();
  });
});

it("notices when another tab ends the database here, and only once it was open", async () => {
  let changed = (_event: { key: string }) => {};
  vi.stubGlobal(
    "addEventListener",
    (type: string, listener: typeof changed) => {
      if (type === "storage") changed = listener;
    },
  );
  const {
    CLEAR_ACCOUNT_CACHE,
    connectFirebase,
    databaseEnded,
    onDatabaseEnded,
  } = await import("./firebase");
  const platform = connectFirebase({});
  const told = vi.fn();
  onDatabaseEnded(told);
  changed({ key: CLEAR_ACCOUNT_CACHE });
  expect(databaseEnded()).toBe(false);

  await platform.loadDb();
  changed({ key: "practice-lab:guest-id" });
  expect(databaseEnded()).toBe(false);
  changed({ key: CLEAR_ACCOUNT_CACHE });
  changed({ key: CLEAR_ACCOUNT_CACHE });
  expect(databaseEnded()).toBe(true);
  expect(told).toHaveBeenCalledOnce();
});

describe("Firestore's offline cache (pass 3, C2)", () => {
  it("shares the cache between tabs on the website", async () => {
    const { localCacheFor } = await import("./firebase");
    sdk.persistentLocalCache.mockClear();
    localCacheFor(sdk as never, false);
    expect(sdk.persistentLocalCache).toHaveBeenCalledWith({
      tabManager: { tabs: "multiple" },
    });
  });

  it("uses the single-tab cache in the app, taking it over after a reload", async () => {
    const { localCacheFor } = await import("./firebase");
    sdk.persistentLocalCache.mockClear();
    localCacheFor(sdk as never, true);
    expect(sdk.persistentSingleTabManager).toHaveBeenCalledWith({
      forceOwnership: true,
    });
    expect(sdk.persistentLocalCache).toHaveBeenCalledWith({
      tabManager: { tabs: "single" },
    });
  });
});

describe("an account's data in the browser after sign-out (F-5)", () => {
  it("clears Firestore's cache before anything reads it, at the start after a sign-out", async () => {
    const {
      CLEAR_ACCOUNT_CACHE,
      connectFirebase,
      markAccountCacheForClearing,
    } = await import("./firebase");
    markAccountCacheForClearing();
    const platform = connectFirebase({});
    // Started at once, not when a page first reads Firestore.
    await vi.waitFor(() =>
      expect(sdk.clearIndexedDbPersistence).toHaveBeenCalledOnce(),
    );
    const db = await platform.loadDb();
    expect(sdk.clearIndexedDbPersistence).toHaveBeenCalledWith(db);
    expect(localStorage.getItem(CLEAR_ACCOUNT_CACHE)).toBeNull();
  });

  it("clears nothing when no account signed out", async () => {
    const { connectFirebase } = await import("./firebase");
    await connectFirebase({}).loadDb();
    expect(sdk.clearIndexedDbPersistence).not.toHaveBeenCalled();
  });

  it("tries again at the next start when another tab still holds the cache", async () => {
    sdk.clearIndexedDbPersistence.mockRejectedValueOnce(
      new Error("failed-precondition"),
    );
    const {
      CLEAR_ACCOUNT_CACHE,
      connectFirebase,
      markAccountCacheForClearing,
    } = await import("./firebase");
    markAccountCacheForClearing();
    await expect(connectFirebase({}).loadDb()).resolves.toBeDefined();
    expect(localStorage.getItem(CLEAR_ACCOUNT_CACHE)).toBe("1");
  });

  it("says whether the account's writes reached the server, waiting a few seconds at most", async () => {
    const { accountWritesSettled, connectFirebase } =
      await import("./firebase");
    expect(await accountWritesSettled(10)).toBe(true); // No Firebase: nothing waits.
    connectFirebase({});
    expect(await accountWritesSettled(10)).toBe(true);
    sdk.waitForPendingWrites.mockImplementationOnce(
      () => new Promise(() => {}),
    );
    expect(await accountWritesSettled(10)).toBe(false);
    sdk.waitForPendingWrites.mockRejectedValueOnce(new Error("cancelled"));
    expect(await accountWritesSettled(10)).toBe(false);
    // However long it takes (routine-edits.ts).
    sdk.waitForPendingWrites.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(resolve, 20)),
    );
    expect(await accountWritesSettled(Infinity)).toBe(true);
  });
});

describe("Google Analytics", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is loaded again for the next event after a load that failed", async () => {
    vi.stubEnv("PROD", true);
    vi.stubGlobal("location", { hostname: "practicelabmusic.com" });
    sdk.initializeApp.mockImplementationOnce(() => {
      throw new Error("offline");
    });
    const { connectFirebase, startGoogleAnalytics } =
      await import("./firebase");
    const handles = connectFirebase({ measurementId: "G-TEST" }) as never;
    expect(await startGoogleAnalytics(handles)).toBeUndefined();
    const loaded = startGoogleAnalytics(handles);
    expect(await loaded).toBeDefined();
    expect(startGoogleAnalytics(handles)).toBe(loaded);
  });
});
