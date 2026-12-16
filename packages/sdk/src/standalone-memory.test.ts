import { afterEach, describe, expect, it, vi } from "vitest";
import type { MemoryRecord } from "@practice-lab/protocol";
import { createStandaloneMemory } from "./standalone-memory";

/** A tiny IndexedDB stand-in: opening fails as many times as asked, and every write is aborted as a full disk aborts it. */
function fakeIndexedDb(failedOpens: number) {
  let opens = 0;
  const db = {
    transaction() {
      const tx: Record<string, unknown> = { error: null };
      const request = { result: undefined };
      tx.objectStore = () => ({ put: () => request, get: () => request });
      // No error event, only abort (the way a quota error ends a transaction).
      setTimeout(() => {
        tx.error = new DOMException("Full", "QuotaExceededError");
        (tx.onabort as (() => void) | undefined)?.();
      });
      return tx;
    },
  };
  return {
    open() {
      const request: Record<string, unknown> = { result: db, error: null };
      const fail = opens++ < failedOpens;
      setTimeout(() => {
        if (fail) {
          request.error = new DOMException("Blocked", "UnknownError");
          (request.onerror as () => void)();
        } else (request.onsuccess as () => void)();
      });
      return request;
    },
  };
}

/** Settles to "hung" if the promise doesn't settle soon. */
const settled = (promise: Promise<unknown>) =>
  Promise.race([
    promise.then(
      () => "resolved",
      (error: Error) => error.name,
    ),
    new Promise((resolve) => setTimeout(() => resolve("hung"), 200)),
  ]);

const record = { id: "a", tool: "t" } as unknown as MemoryRecord;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("lab.memory in a downloaded tool (bug hunt 15 December)", () => {
  it("fails a write the browser aborts (storage full) instead of waiting forever", async () => {
    vi.stubGlobal("indexedDB", fakeIndexedDb(0));
    const memory = createStandaloneMemory();
    expect(await settled(memory.put(record))).toBe("QuotaExceededError");
  });

  it("tries to open storage again after a failed open", async () => {
    vi.stubGlobal("indexedDB", fakeIndexedDb(1));
    const memory = createStandaloneMemory();
    expect(await settled(memory.put(record))).toBe("UnknownError");
    // The next call opens again (and gets as far as the write).
    expect(await settled(memory.put(record))).not.toBe("UnknownError");
  });
});
