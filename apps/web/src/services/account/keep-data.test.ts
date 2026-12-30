import { afterEach, describe, expect, it, vi } from "vitest";
import {
  NOT_KEPT_TEXT,
  NOT_KEPT_TOLD_KEY,
  SAVE_FAILED_TEXT,
  dismissStorageNotice,
  keepDataOnDevice,
  resetKeepData,
  storageNotice,
  subscribeStorageNotice,
  tellSaveFailed,
  type KeepDataEnv,
} from "./keep-data";
import { LocalProgressRepository, ProgressStoreError } from "../tools/progress";

function memoryStore() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

function env(over: Partial<KeepDataEnv> = {}): KeepDataEnv {
  return {
    storage: {
      persist: vi.fn(async () => false),
      persisted: vi.fn(async () => false),
    },
    safari: true,
    standalone: false,
    native: false,
    store: memoryStore(),
    ...over,
  };
}

afterEach(() => {
  resetKeepData();
  vi.unstubAllGlobals();
});

describe("asking the browser to keep saved data (D-5)", () => {
  it("asks once per page load, and says once in plain words when Safari refuses", async () => {
    const e = env();
    const changes = vi.fn();
    subscribeStorageNotice(changes);
    expect(await keepDataOnDevice(e)).toBe(false);
    expect(await keepDataOnDevice(e)).toBe(false);
    expect(e.storage!.persist).toHaveBeenCalledTimes(1);
    expect(storageNotice()).toEqual({
      kind: "not-kept",
      text: NOT_KEPT_TEXT,
    });
    expect(NOT_KEPT_TEXT).toMatch(/seven days/);
    expect(NOT_KEPT_TEXT).toMatch(/Home Screen/);
    expect(changes).toHaveBeenCalledTimes(1);
    dismissStorageNotice();
    expect(storageNotice()).toBeNull();
  });

  it("says it once per device: not again on the next page load", async () => {
    const store = memoryStore();
    await keepDataOnDevice(env({ store }));
    expect(store.getItem(NOT_KEPT_TOLD_KEY)).not.toBeNull();
    resetKeepData();
    await keepDataOnDevice(env({ store }));
    expect(storageNotice()).toBeNull();
  });

  it("says nothing when the browser agrees or already keeps it", async () => {
    await keepDataOnDevice(
      env({
        storage: { persist: async () => true, persisted: async () => false },
      }),
    );
    expect(storageNotice()).toBeNull();
    resetKeepData();
    const persist = vi.fn(async () => false);
    await keepDataOnDevice(
      env({ storage: { persist, persisted: async () => true } }),
    );
    expect(persist).not.toHaveBeenCalled();
    expect(storageNotice()).toBeNull();
  });

  it("says nothing in the iPhone app or from the Home Screen", async () => {
    const native = env({ native: true });
    await keepDataOnDevice(native);
    expect(native.storage!.persist).not.toHaveBeenCalled();
    expect(storageNotice()).toBeNull();
    resetKeepData();
    await keepDataOnDevice(env({ standalone: true }));
    expect(storageNotice()).toBeNull();
  });

  it("says nothing in another browser that refuses, and speaks up in an older Safari it can't ask", async () => {
    const chrome = env({ safari: false });
    await keepDataOnDevice(chrome);
    expect(chrome.storage!.persist).toHaveBeenCalled();
    expect(storageNotice()).toBeNull();
    resetKeepData();
    await keepDataOnDevice(env({ safari: false, storage: null }));
    expect(storageNotice()).toBeNull();
    resetKeepData();
    // An older Safari with no way to ask still clears data after seven days.
    await keepDataOnDevice(env({ storage: null }));
    expect(storageNotice()?.text).toBe(NOT_KEPT_TEXT);
  });

  it("never throws, even when asking or remembering fails", async () => {
    const throwing = env({
      storage: {
        persist: async () => {
          throw new Error("no");
        },
        persisted: async () => false,
      },
      store: {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {},
      },
    });
    await expect(keepDataOnDevice(throwing)).resolves.toBe(false);
  });
});

describe("a save the device turned away (D-6)", () => {
  it("is said once per page load", () => {
    const changes = vi.fn();
    subscribeStorageNotice(changes);
    tellSaveFailed();
    dismissStorageNotice();
    tellSaveFailed();
    expect(storageNotice()).toBeNull();
    expect(changes).toHaveBeenCalledTimes(2);
    expect(SAVE_FAILED_TEXT).not.toMatch(/Quota|DOMException/);
  });

  it("is a plain-words error from the device's progress store, not the browser's", async () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new DOMException("quota", "QuotaExceededError");
      },
    });
    const error = await new LocalProgressRepository()
      .save("metronome", { bpm: 90 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ProgressStoreError);
    expect((error as Error).message).toMatch(/storage is full or blocked/);
  });
});
