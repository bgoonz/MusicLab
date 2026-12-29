import { describe, expect, it } from "vitest";
import {
  OfflineFirstProgressRepository,
  forgetAccountProgress,
  type KeyValueStore,
} from "./offline-progress";
import type { ProgressRepository } from "./progress";

class MapStore implements KeyValueStore {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
}

/** A stand-in for Firestore that can go offline: offline, writes hang and reads fail, as with no network. */
class FakeAccount implements ProgressRepository {
  data = new Map<string, unknown>();
  online = true;
  hangOnLoad = false;
  #waiting: (() => void)[] = [];

  #gate(): Promise<void> {
    if (this.online) return Promise.resolve();
    return new Promise((resolve) => this.#waiting.push(resolve));
  }
  reconnect() {
    this.online = true;
    for (const resolve of this.#waiting.splice(0)) resolve();
  }
  async load(toolId: string) {
    if (this.hangOnLoad) return new Promise<never>(() => {});
    if (!this.online) throw new Error("client is offline");
    return this.data.get(toolId) ?? null;
  }
  async save(toolId: string, data: unknown) {
    await this.#gate();
    this.data.set(toolId, data);
  }
  async clear(toolId: string) {
    await this.#gate();
    this.data.delete(toolId);
  }
  async list() {
    if (!this.online) throw new Error("client is offline");
    return [...this.data].map(([toolId, data]) => ({ toolId, data }));
  }
  async clearAll() {
    this.data.clear();
  }
}

function setup() {
  const account = new FakeAccount();
  const store = new MapStore();
  let time = 1;
  const repo = new OfflineFirstProgressRepository(account, "uid1", {
    store,
    loadTimeoutMs: 20,
    now: () => time++,
  });
  return { account, store, repo };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("practice progress offline", () => {
  it("keeps the newer of two saves made in the same millisecond (bug hunt, 10 December)", async () => {
    const account = new FakeAccount();
    const slow: ProgressRepository = {
      load: (id) => account.load(id),
      save: async (id, data) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        await account.save(id, data);
      },
      clear: (id) => account.clear(id),
      list: () => account.list(),
      clearAll: () => account.clearAll(),
    };
    const repo = new OfflineFirstProgressRepository(slow, "uid1", {
      store: new MapStore(),
      now: () => 1000,
    });
    await repo.save("tool", { score: 1 });
    await repo.save("tool", { score: 2 });
    await new Promise((resolve) => setTimeout(resolve, 30));
    await repo.flush();
    expect(account.data.get("tool")).toEqual({ score: 2 });
    expect(await repo.load("tool")).toEqual({ score: 2 });
  });

  it("saves at once while offline, and reaches the account when the connection is back", async () => {
    const { account, repo } = setup();
    account.online = false;
    await repo.save("metronome", { bpm: 90 }); // resolves although the account can't be reached
    expect(await repo.load("metronome")).toEqual({ bpm: 90 });
    expect(repo.pendingCount()).toBe(1);
    expect(account.data.has("metronome")).toBe(false);

    account.reconnect();
    await settle();
    expect(account.data.get("metronome")).toEqual({ bpm: 90 });
    expect(repo.pendingCount()).toBe(0);
  });

  it("sends saves left from an earlier session on flush", async () => {
    const { account, store } = setup();
    // The app was closed before the write got through, and Firestore's own queue was lost with it.
    const lost = new FakeAccount();
    lost.online = false;
    const before = new OfflineFirstProgressRepository(lost, "uid1", { store });
    await before.save("drill", { level: 3 });

    const after = new OfflineFirstProgressRepository(account, "uid1", {
      store,
    });
    expect(after.pendingCount()).toBe(1);
    await after.flush();
    expect(account.data.get("drill")).toEqual({ level: 3 });
    expect(after.pendingCount()).toBe(0);
  });

  it("never lets a slow send mark a newer save as sent", async () => {
    const { account, repo } = setup();
    account.online = false;
    await repo.save("t", { n: 1 });
    await repo.save("t", { n: 2 });
    account.reconnect();
    await repo.flush();
    expect(account.data.get("t")).toEqual({ n: 2 });
    expect(await repo.load("t")).toEqual({ n: 2 });
    expect(repo.pendingCount()).toBe(0);
  });

  it("loads the device's copy when the account doesn't answer in time", async () => {
    const { account, repo } = setup();
    await repo.save("t", { n: 1 });
    await repo.flush();
    account.hangOnLoad = true;
    expect(await repo.load("t")).toEqual({ n: 1 });
  });

  it("loads the device's copy when the account is offline", async () => {
    const { account, repo } = setup();
    account.data.set("t", { n: 5 });
    expect(await repo.load("t")).toEqual({ n: 5 }); // keeps a copy
    account.online = false;
    expect(await repo.load("t")).toEqual({ n: 5 });
  });

  it("still reports an error when there is no copy anywhere", async () => {
    const { account, repo } = setup();
    account.online = false;
    await expect(repo.load("never-seen")).rejects.toThrow("offline");
  });

  it("keeps a clear made offline", async () => {
    const { account, repo } = setup();
    account.data.set("t", { n: 1 });
    account.online = false;
    await repo.clear("t");
    expect(await repo.load("t")).toBeNull();
    account.reconnect();
    await repo.flush();
    expect(account.data.has("t")).toBe(false);
  });

  it("lists the account's progress with saves not yet sent on top", async () => {
    const { account, repo } = setup();
    account.data.set("a", 1);
    account.data.set("b", 2);
    account.online = false;
    await repo.save("b", 3);
    await repo.clear("a");
    account.online = true; // reads work again; the writes are still waiting
    expect(await repo.list()).toEqual([{ toolId: "b", data: 3 }]);
  });

  it("lists the device's copies when the account can't be reached", async () => {
    const { account, repo } = setup();
    account.online = false;
    await repo.save("x", { n: 1 });
    expect(await repo.list()).toEqual([{ toolId: "x", data: { n: 1 } }]);
  });

  it("still saves when this runtime's localStorage throws", async () => {
    const original = Object.getOwnPropertyDescriptor(
      globalThis,
      "localStorage",
    );
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new TypeError("no localStorage file");
      },
    });
    try {
      const account = new FakeAccount();
      const repo = new OfflineFirstProgressRepository(account, "uid-throw");
      await repo.save("drill", { best: 1 });
      await settle();
      expect(account.data.get("drill")).toEqual({ best: 1 });
      expect(await repo.load("drill")).toEqual({ best: 1 });
    } finally {
      if (original) Object.defineProperty(globalThis, "localStorage", original);
      else Reflect.deleteProperty(globalThis, "localStorage");
    }
  });

  describe("on a device whose storage is full", () => {
    const refuse = () => {
      throw new DOMException("full", "QuotaExceededError");
    };

    it("a save is finished only once the account has it", async () => {
      const { account, store, repo } = setup();
      store.setItem = refuse;
      await repo.save("drill", { best: 9 });
      expect(account.data.get("drill")).toEqual({ best: 9 });
      expect(repo.pendingCount()).toBe(0);
      expect(await repo.load("drill")).toEqual({ best: 9 });
    });

    it("a save that reached neither fails, and is sent when the connection is back", async () => {
      const { account, store, repo } = setup();
      store.setItem = refuse;
      account.online = false;
      await expect(repo.save("drill", { best: 9 })).rejects.toMatchObject({
        code: "store-full",
      });
      expect(await repo.load("drill")).toEqual({ best: 9 });
      expect(repo.pendingCount()).toBe(1);
      account.reconnect();
      await repo.flush();
      expect(account.data.get("drill")).toEqual({ best: 9 });
      expect(repo.pendingCount()).toBe(0);
    });

    it("an older copy waiting on the device never goes back over a newer save", async () => {
      const { account, store, repo } = setup();
      account.online = false;
      await repo.save("drill", { n: 1 });
      store.setItem = refuse;
      await expect(repo.save("drill", { n: 2 })).rejects.toThrow();
      account.reconnect();
      await repo.flush();
      expect(account.data.get("drill")).toEqual({ n: 2 });
      // The next start of the app has nothing old left to send.
      const next = new OfflineFirstProgressRepository(account, "uid1", {
        store,
      });
      await next.flush();
      expect(account.data.get("drill")).toEqual({ n: 2 });
    });
  });

  it("keeps each account's progress apart", async () => {
    const { account, store } = setup();
    const one = new OfflineFirstProgressRepository(account, "one", { store });
    const two = new OfflineFirstProgressRepository(account, "two", { store });
    account.online = false;
    await one.save("t", "mine");
    expect(two.pendingCount()).toBe(0);
    await expect(two.load("t")).rejects.toThrow();
  });
});

describe("forgetting an account's progress on this device (F-5)", () => {
  const entry = (pending: "save" | "clear" | null) =>
    JSON.stringify({ data: { best: 3 }, pending, at: 1 });
  const PREFIX = "practice-lab:offline-progress:";

  it("drops what the account already has at sign-out, and keeps a save still waiting to be sent", () => {
    const store = new MapStore();
    store.setItem(`${PREFIX}uid-1:sent`, entry(null));
    store.setItem(`${PREFIX}uid-1:waiting`, entry("save"));
    store.setItem(`${PREFIX}uid-1:clearing`, entry("clear"));
    store.setItem(`${PREFIX}uid-2:other`, entry(null));
    store.setItem("practice-lab:theme", "dark");
    expect(forgetAccountProgress("uid-1", false, store)).toBe(1);
    expect([...store.map.keys()].sort()).toEqual([
      `${PREFIX}uid-1:clearing`,
      `${PREFIX}uid-1:waiting`,
      `${PREFIX}uid-2:other`,
      "practice-lab:theme",
    ]);
  });

  it("drops all of it when the account is deleted", () => {
    const store = new MapStore();
    store.setItem(`${PREFIX}uid-1:sent`, entry(null));
    store.setItem(`${PREFIX}uid-1:waiting`, entry("save"));
    store.setItem(`${PREFIX}uid-1:broken`, "{not json");
    store.setItem(`${PREFIX}uid-2:other`, entry(null));
    expect(forgetAccountProgress("uid-1", true, store)).toBe(3);
    expect([...store.map.keys()]).toEqual([`${PREFIX}uid-2:other`]);
  });
});
