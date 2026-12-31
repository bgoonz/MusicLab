import "fake-indexeddb/auto";
import { beforeEach, expect, it, vi } from "vitest";

const NAME = "openrouter";
const KEPT = "practice-lab:secret:openrouter";
let kept: Map<string, string>;

/** The module as a page just opened has it: it hasn't read the encryption key yet. */
async function page() {
  vi.resetModules();
  const { BrowserSecretStore } = await import("./secrets");
  return new BrowserSecretStore();
}

beforeEach(() => {
  vi.restoreAllMocks();
  kept = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
});

it("keeps the saved key when the browser's database doesn't open once, and reads it the next time", async () => {
  await (await page()).set(NAME, "a value");
  const later = await page();
  vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
    throw new Error("Connection to Indexed Database server lost");
  });
  expect(await later.get(NAME)).toBeNull();
  expect(kept.has(KEPT)).toBe(true);
  expect(await later.get(NAME)).toBe("a value");
});

it("drops a value that can't be read with the key there is", async () => {
  await (await page()).set(NAME, "a value");
  kept.set(KEPT, "{broken");
  expect(await (await page()).get(NAME)).toBeNull();
  expect(kept.has(KEPT)).toBe(false);
});

it("two tabs saving at once for the first time use the same key", async () => {
  await new Promise((resolve) => {
    const gone = indexedDB.deleteDatabase("practice-lab-keys");
    gone.onsuccess = resolve;
    gone.onerror = resolve;
  });
  const one = await page();
  const two = await page();
  await Promise.all([one.set("one", "1"), two.set("two", "2")]);
  const next = await page();
  expect([await next.get("one"), await next.get("two")]).toEqual(["1", "2"]);
});
