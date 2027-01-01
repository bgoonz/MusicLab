import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OfflineFirstProgressRepository,
  forgetAccountProgress,
  offlineFirstProgress,
  type KeyValueStore,
} from "./offline-progress";
import type { ProgressRepository } from "./progress";
import { createSetup, setupKey } from "./setups";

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

/** As Firestore says it can't be reached. */
const unreachable = () =>
  Object.assign(new Error("client is offline"), { code: "unavailable" });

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
    if (!this.online) throw unreachable();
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
    if (!this.online) throw unreachable();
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

  it("still reports an error when the account refuses, and for a setup, which is replaced whole", async () => {
    const { account, repo } = setup();
    account.online = false;
    await expect(repo.load("setup:never-seen")).rejects.toThrow("offline");
    account.load = async () => {
      throw Object.assign(new Error("Missing permissions"), {
        code: "permission-denied",
      });
    };
    await expect(repo.load("never-seen")).rejects.toThrow("permissions");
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

  it("a look for a copy gives what the open tool has, and its next save still keeps another device's", async () => {
    const { account, repo } = setup();
    account.data.set("t", { bpm: 80, best: { easy: 1 } });
    await repo.load("t");
    // Practiced on the phone meanwhile; then Save setup here.
    account.data.set("t", { bpm: 80, best: { easy: 1, hard: 5 } });
    expect(await repo.peek("t")).toEqual({ bpm: 80, best: { easy: 1 } });
    // Another tool, not open here: what the account has, and nothing is kept of the look.
    account.data.set("u", { bpm: 60 });
    expect(await repo.peek("u")).toEqual({ bpm: 60 });
    expect(await repo.peek("none")).toBeNull();
    account.data.set("u", { bpm: 61 });
    expect(await repo.peek("u")).toEqual({ bpm: 61 });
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

  describe("a save that waited while another device went on (bug hunt, 30 December)", () => {
    const HOUR = 3_600_000;
    function later(there: { data: unknown; at: number } | null) {
      const base = setup();
      const loadDated = async () => {
        if (!base.account.online) throw unreachable();
        return there;
      };
      if (there) base.account.data.set("t", there.data);
      const remote = Object.assign(base.account, { loadDated });
      let time = 0;
      const repo = new OfflineFirstProgressRepository(remote, "uid1", {
        store: base.store,
        loadTimeoutMs: 20,
        now: () => time,
      });
      const waiting = (entry: object) =>
        base.store.setItem(
          "practice-lab:offline-progress:uid1:t",
          JSON.stringify(entry),
        );
      return { ...base, repo, waiting, at: (ms: number) => void (time = ms) };
    }
    const old = {
      data: { bpm: 60, best: 9, tally: { C: "110" } },
      pending: "save",
      at: HOUR,
    };
    const newer = {
      data: { bpm: 90, best: 7, tally: { C: "1111" } },
      at: 3 * HOUR,
    };

    it("keeps the best of both and the newer settings, on the account and in the tool", async () => {
      const { account, repo, waiting, at } = later(newer);
      waiting(old);
      at(24 * HOUR);
      const kept = { bpm: 90, best: 9, tally: { C: "11011" } };
      expect(await repo.load("t")).toEqual(kept);
      expect(account.data.get("t")).toEqual(kept);
      expect(repo.pendingCount()).toBe(0);
    });

    it("goes as it is when the account has nothing newer", async () => {
      const { account, repo, waiting, at } = later({ ...newer, at: 1 });
      waiting(old);
      at(24 * HOUR);
      await repo.flush();
      expect(account.data.get("t")).toEqual(old.data);
    });

    it("doesn't clear progress made after the clear", async () => {
      const { account, repo, waiting, at } = later(newer);
      waiting({ data: null, pending: "clear", at: HOUR });
      at(24 * HOUR);
      await repo.flush();
      expect(account.data.get("t")).toEqual(newer.data);
      expect(await repo.load("t")).toEqual(newer.data);
    });

    it("doesn't take this device's own held-up save for a newer one", async () => {
      const { account, store } = setup();
      let time = HOUR;
      const saved = { at: 0 };
      const answers: (() => void)[] = [];
      let connected = false;
      const remote = Object.assign(account, {
        // As Firestore: held up without a connection, and dated when it arrives.
        save: async (toolId: string, data: unknown) => {
          if (!connected)
            await new Promise<void>((resolve) => answers.push(resolve));
          account.data.set(toolId, data);
          saved.at = time;
        },
        loadDated: async (toolId: string) =>
          account.data.has(toolId)
            ? { data: account.data.get(toolId), at: saved.at }
            : null,
      });
      const repo = new OfflineFirstProgressRepository(remote, "uid1", {
        store,
        loadTimeoutMs: 20,
        now: () => time,
      });
      await repo.save("t", { bpm: 60, log: ["mon"] });
      await settle();
      time += 1_000;
      await repo.save("t", { bpm: 120, log: ["mon", "tue"] });
      time += 60_000;
      connected = true;
      for (const answer of answers) answer();
      await repo.flush();
      expect(account.data.get("t")).toEqual({ bpm: 120, log: ["mon", "tue"] });
      expect(await repo.load("t")).toEqual({ bpm: 120, log: ["mon", "tue"] });
    });

    it("keeps the other device's best when the tool still open here saves again", async () => {
      const { account, repo, waiting, at } = later({
        data: { bpm: 90, best: 20 },
        at: 3 * HOUR,
      });
      waiting(old);
      at(24 * HOUR);
      await repo.flush();
      await repo.save("t", { bpm: 70, best: 10 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({
        bpm: 70,
        best: 20,
        tally: { C: "110" },
      });
    });

    it("keeps what another device saved while this one had an older copy, whatever the dates", async () => {
      const { account, repo, at } = later({
        data: { bpm: 60, best: 5 },
        at: 0,
      });
      at(HOUR);
      expect(await repo.load("t")).toEqual({ bpm: 60, best: 5 });
      // Tuesday, on the phone; this tablet has no connection until Thursday.
      const there = {
        data: { bpm: 90, best: 20, tally: { C: "1" } },
        at: 24 * HOUR,
      };
      (account as unknown as { loadDated: unknown }).loadDated = async () =>
        there;
      account.data.set("t", there.data);
      account.online = false;
      at(72 * HOUR);
      expect(await repo.load("t")).toEqual({ bpm: 60, best: 5 });
      // The connection is back before the save: no wait tells of it.
      account.online = true;
      await repo.save("t", { bpm: 70, best: 8 });
      await repo.flush();
      const kept = { bpm: 70, best: 20, tally: { C: "1" } };
      expect(account.data.get("t")).toEqual(kept);
      // And so do the next ones, from the tool that never saw it.
      await repo.save("t", { bpm: 75, best: 9 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ ...kept, bpm: 75 });
    });

    it("a tool left open looks again before it saves", async () => {
      const { account, repo, at } = later({ data: { best: 5 }, at: 0 });
      at(HOUR);
      await repo.load("t");
      const there = { data: { best: 20 }, at: HOUR + 60_000 };
      (account as unknown as { loadDated: unknown }).loadDated = async () =>
        there;
      account.data.set("t", there.data);
      at(2 * HOUR);
      await repo.save("t", { best: 8 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ best: 20 });
    });

    it("Save setup in an open tool keeps what is on screen, and the tool's next save another device's progress", async () => {
      const { account, repo, at } = later({ data: { best: 5 }, at: 0 });
      account.data.set("t", { best: 5, bpm: 80 });
      at(HOUR);
      await repo.load("t");
      // Practiced on the phone while the tool stays open here.
      const there = { data: { best: 20, bpm: 80 }, at: HOUR + 60_000 };
      (account as unknown as { loadDated: unknown }).loadDated = async () =>
        there;
      account.data.set("t", there.data);
      at(2 * HOUR);
      const made = await createSetup(
        {
          progress: repo,
          setups: { save: async (s: unknown) => s } as never,
        },
        {
          name: "Mine",
          tool: { kind: "template", file: "t" } as never,
          toolTitle: "T",
          fromKey: "t",
          settings: null,
        },
      );
      expect(await repo.load(setupKey(made.id))).toEqual({ best: 5, bpm: 80 });
      await repo.save("t", { best: 8, bpm: 90 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ best: 20, bpm: 90 });
    });

    it("a tool first opened with no connection starts afresh and doesn't replace the account's progress", async () => {
      const { account, repo, at } = later({
        data: { bpm: 90, bests: { "C-G": 40, "D-A": 30 } },
        at: HOUR,
      });
      account.online = false;
      at(24 * HOUR);
      expect(await repo.load("t")).toBeNull();
      expect(await repo.load("t")).toBeNull();
      await repo.save("t", { bpm: 60, bests: { "C-G": 35 } });
      account.reconnect();
      await repo.flush();
      expect(account.data.get("t")).toEqual({
        bpm: 60,
        bests: { "C-G": 40, "D-A": 30 },
      });
    });

    it("a save made before the account has answered is joined with what it holds, and so is the next", async () => {
      const { account, repo, at } = later({
        data: { bpm: 90, bests: { "C-G": 40, "D-A": 30 } },
        at: HOUR,
      });
      at(24 * HOUR);
      const there = account.data.get("t");
      let answer: (data: never) => void = () => {};
      account.load = () => new Promise((resolve) => (answer = resolve));
      const loading = repo.load("t");
      await repo.save("t", { bpm: 60, bests: { "C-G": 35 } });
      await repo.flush();
      const joined = { bpm: 60, bests: { "C-G": 40, "D-A": 30 } };
      expect(account.data.get("t")).toEqual(joined);
      answer(there as never);
      await loading;
      await repo.save("t", { bpm: 65, bests: { "C-G": 36 } });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ ...joined, bpm: 65 });
    });

    it("an answer that comes once the tool has stopped waiting isn't taken for what the tool has", async () => {
      const { account, repo, at } = later({ data: { best: 20 }, at: HOUR });
      at(24 * HOUR);
      const there = account.data.get("t");
      let answer: (data: never) => void = () => {};
      account.load = () => new Promise((resolve) => (answer = resolve));
      expect(await repo.load("t", { within: 5 })).toBeNull();
      answer(there as never);
      await Promise.resolve();
      await repo.save("t", { bpm: 60, best: 3 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ bpm: 60, best: 20 });
    });

    it("a Reset pressed there still clears it", async () => {
      const { account, repo, at } = later({ data: { best: 9 }, at: HOUR });
      account.online = false;
      at(24 * HOUR);
      await repo.load("t");
      await repo.clear("t");
      account.reconnect();
      await repo.flush();
      expect(account.data.has("t")).toBe(false);
    });

    it("two tabs of one browser keep the best of both", async () => {
      const { account, repo, store, at } = later({ data: { best: 5 }, at: 0 });
      at(HOUR);
      const other = new OfflineFirstProgressRepository(account, "uid1", {
        store,
        loadTimeoutMs: 20,
        now: () => HOUR,
      });
      await repo.load("t");
      await other.load("t");
      await other.save("t", { best: 20, bpm: 90 });
      await other.flush();
      await repo.save("t", { best: 8, bpm: 60 });
      await repo.flush();
      expect(account.data.get("t")).toEqual({ best: 20, bpm: 60 });
    });

    it("stays waiting when the account can't be read", async () => {
      const { account, repo, waiting, at } = later(newer);
      account.online = false;
      waiting(old);
      at(24 * HOUR);
      expect(await repo.load("t")).toEqual(old.data);
      expect(repo.pendingCount()).toBe(1);
    });
  });

  // Bug hunt, round 5: the real getDoc answers from Firestore's own cache with no connection; it doesn't fail.
  describe("an account that answers from its cache", () => {
    const HOUR = 3_600_000;
    function cached(first: unknown) {
      const store = new MapStore();
      const server = { data: first, at: 0 };
      const cache = { data: first };
      const net = { online: true, failNext: false };
      let time = HOUR;
      const remote: ProgressRepository = {
        load: async () => {
          if (net.online) cache.data = server.data;
          return cache.data;
        },
        loadWithSource: async () => {
          if (net.online) cache.data = server.data;
          return { data: cache.data, cached: !net.online };
        },
        loadDated: async () => {
          if (!net.online) throw unreachable();
          return server.data === null ? null : { ...server };
        },
        save: async (_id, data) => {
          if (!net.online) return new Promise<never>(() => {});
          if (net.failNext) {
            net.failNext = false;
            throw unreachable();
          }
          Object.assign(server, { data, at: time });
          cache.data = data;
        },
        clear: async () => void Object.assign(server, { data: null }),
        list: async () => [],
        clearAll: async () => {},
      };
      const open = () =>
        new OfflineFirstProgressRepository(remote, "uid1", {
          store,
          loadTimeoutMs: 20,
          now: () => time,
        });
      const elsewhere = (data: unknown) =>
        Object.assign(server, { data, at: time });
      return {
        server,
        net,
        open,
        elsewhere,
        store,
        later: (ms: number) => void (time += ms),
      };
    }

    it("a tool opened with no connection doesn't replace another device's newer progress", async () => {
      const { server, net, open, elsewhere, later } = cached({
        bpm: 60,
        best: 5,
        sound: "click",
      });
      await open().load("t");
      later(24 * HOUR);
      elsewhere({ bpm: 60, best: 40, sound: "wood", custom: { levels: [1] } });
      later(24 * HOUR);
      net.online = false;
      const repo = open();
      expect(await repo.load("t")).toMatchObject({ best: 5 });
      net.online = true;
      later(1_000);
      await repo.save("t", { bpm: 70, best: 6, sound: "click" });
      await repo.flush();
      expect(server.data).toEqual({
        bpm: 70,
        best: 40,
        sound: "wood",
        custom: { levels: [1] },
      });
    });

    it("nor when the page closed before its save was sent", async () => {
      const { server, net, open, elsewhere, later } = cached({ best: 5 });
      await open().load("t");
      elsewhere({ best: 40 });
      net.online = false;
      const repo = open();
      await repo.load("t");
      await repo.save("t", { best: 6 });
      await settle();
      net.online = true;
      later(1_000);
      await open().flush();
      expect(server.data).toEqual({ best: 40 });
    });

    const tab = (id: string, notes: string) => ({ id, tab: notes });
    it("keeps the tab another device wrote on, and a tab deleted here stays deleted", async () => {
      const { server, open, elsewhere, later } = cached({
        bpm: 60,
        mine: [tab("a", "old"), tab("b", "b")],
      });
      const repo = open();
      await repo.load("t");
      elsewhere({ bpm: 60, mine: [tab("a", "longer"), tab("b", "b")] });
      later(HOUR);
      await repo.save("t", { bpm: 90, mine: [tab("a", "old"), tab("b", "b")] });
      await repo.flush();
      expect(server.data).toEqual({
        bpm: 90,
        mine: [tab("a", "longer"), tab("b", "b")],
      });
      await repo.save("t", { bpm: 90, mine: [tab("a", "old")] });
      await repo.flush();
      expect(server.data).toEqual({ bpm: 90, mine: [tab("a", "longer")] });
      // And one deleted elsewhere doesn't come back from the tool still open here.
      elsewhere({ bpm: 90, mine: [] });
      later(HOUR);
      await repo.save("t", { bpm: 95, mine: [tab("a", "old")] });
      await repo.flush();
      expect(server.data).toEqual({ bpm: 95, mine: [] });
    });

    it("keeps passages and a pattern saved elsewhere since", async () => {
      const passage = (name: string) => ({ name, link: "x", start: 1, end: 2 });
      const { server, open, elsewhere, later } = cached({
        rate: 1,
        passages: [passage("a")],
        custom: null,
      });
      const repo = open();
      await repo.load("t");
      elsewhere({
        rate: 1,
        passages: [passage("b"), passage("a")],
        custom: { levels: [2, 0] },
      });
      later(HOUR);
      await repo.save("t", {
        rate: 0.5,
        passages: [passage("c"), passage("a")],
        custom: null,
      });
      await repo.flush();
      expect(server.data).toEqual({
        rate: 0.5,
        passages: [passage("b"), passage("a"), passage("c")],
        custom: { levels: [2, 0] },
      });
    });

    it("a save made while the account is being asked keeps what it answers", async () => {
      const { server, open, elsewhere, later } = cached({ best: 1, songs: {} });
      const repo = open();
      await repo.load("t");
      elsewhere({ best: 1, songs: { x: { capo: 2 } } });
      later(HOUR);
      const first = repo.save("t", { best: 2, songs: {} });
      const second = repo.save("t", { best: 3, songs: {} });
      await Promise.all([first, second]);
      await repo.flush();
      expect(server.data).toEqual({ best: 3, songs: { x: { capo: 2 } } });
    });

    it("another device's save isn't lost, nor this one's, when sending fails once", async () => {
      const { server, open, elsewhere, later, net } = cached({ a: 1, b: 1 });
      const repo = open();
      await repo.load("t");
      elsewhere({ a: 1, b: 2 });
      later(HOUR);
      net.failNext = true;
      await repo.save("t", { a: 2, b: 1 });
      await settle();
      expect(server.data).toEqual({ a: 1, b: 2 });
      await repo.flush();
      expect(server.data).toEqual({ a: 2, b: 2 });
      later(HOUR);
      elsewhere({ a: 2, b: 3 });
      later(HOUR);
      await repo.save("t", { a: 5, b: 1 });
      await repo.flush();
      expect(server.data).toEqual({ a: 5, b: 3 });
    });

    it("a Reset on another device isn't undone by a tool left open here", async () => {
      const { server, open, elsewhere, later } = cached({
        bpm: 60,
        best: 20,
        bests: { a: { right: 9 }, b: 5 },
        tally: { C: "110", D: "1" },
        tallies: { note: { C: "1" } },
        mine: [tab("a", "a")],
      });
      const repo = open();
      await repo.load("t");
      elsewhere(null);
      later(HOUR);
      const played = {
        bpm: 60,
        best: 20,
        bests: { a: { right: 9 }, b: 7 },
        tally: { C: "1100", D: "1" },
        tallies: { note: { C: "11" } },
        mine: [tab("a", "a"), tab("n", "new")],
      };
      const left = {
        bpm: 60,
        best: 0,
        bests: { b: 7 },
        tally: { C: "0" },
        tallies: { note: { C: "1" } },
        mine: [tab("n", "new")],
      };
      await repo.save("t", played);
      await repo.flush();
      expect(server.data).toEqual(left);
      // The tool still shows its old results and sends them each time.
      await repo.save("t", { ...played, bpm: 70 });
      await repo.flush();
      expect(server.data).toEqual({ ...left, bpm: 70 });
      await repo.save("t", { ...played, bpm: 70, best: 22 });
      await repo.flush();
      expect(server.data).toEqual({ ...left, bpm: 70, best: 22 });
    });

    it("the first save of a tool goes whole though the account has nothing", async () => {
      const { server, open, later, net } = cached(null);
      const repo = open();
      await repo.load("t");
      net.failNext = true;
      await repo.save("t", { best: 4, tally: { C: "1" } });
      later(HOUR);
      await repo.flush();
      expect(server.data).toEqual({ best: 4, tally: { C: "1" } });
    });

    it("a best reset here stays reset after another device's data was met", async () => {
      const { server, open, elsewhere, later } = cached({ best: 20, ref: 440 });
      const repo = open();
      await repo.load("t");
      elsewhere({ best: 20, ref: 442 });
      later(HOUR);
      await repo.save("t", { best: 0, ref: 440 });
      await repo.flush();
      expect(server.data).toEqual({ best: 0, ref: 442 });
      // A new best made there meanwhile stays.
      elsewhere({ best: 25, ref: 442 });
      later(HOUR);
      await repo.save("t", { best: 3, ref: 440 });
      await repo.flush();
      expect(server.data).toEqual({ best: 25, ref: 442 });
    });

    it("keeps no second copy of what was sent", async () => {
      const { open, store } = cached({ best: 1 });
      const repo = open();
      await repo.load("t");
      await repo.save("t", { best: 2 });
      await repo.flush();
      expect([...store.map.values()].join()).not.toContain('"base"');
    });
  });

  it("a backup waits for the account, and fails rather than leave some out", async () => {
    const { account, repo } = setup();
    account.data.set("elsewhere", 1);
    await repo.save("here", 2);
    await settle();
    const list = account.list.bind(account);
    // Slower than the device's own answer.
    account.list = () =>
      new Promise((resolve) => setTimeout(() => resolve(list()), 60));
    expect((await repo.list()).map((p) => p.toolId)).toEqual(["here"]);
    expect((await repo.list({ whole: true })).map((p) => p.toolId)).toEqual([
      "elsewhere",
      "here",
    ]);
    account.list = async () => Promise.reject(new Error("no answer"));
    await expect(repo.list({ whole: true })).rejects.toThrow("no answer");
  });

  it("opens a tool on the account's progress the second time, after a first try that gave up", async () => {
    const { account, repo } = setup();
    account.data.set("t", { best: 7 });
    const answers: (() => void)[] = [];
    const load = account.load.bind(account);
    account.load = async (id: string) => {
      await new Promise<void>((done) => answers.push(done));
      return load(id);
    };
    const first = repo.load("t", { within: 20 });
    const second = repo.load("t", { within: 5_000 });
    expect(await first).toBeNull();
    answers.forEach((answer) => answer());
    expect(await second).toEqual({ best: 7 });
  });

  it("a saved setup that never opened isn't replaced by its tool's start: only what is changed after that goes in", async () => {
    const { account, store, repo } = setup();
    const id = "setup:blues";
    const mine = { chart: ["A7", "D7"], bpm: 96, loop: true };
    account.data.set(id, mine);
    const load = account.load.bind(account);
    Object.assign(account, {
      loadDated: async () => ({ data: await load(id), at: 0 }),
    });
    account.hangOnLoad = true;
    await expect(repo.load(id, { within: 5 })).rejects.toThrow();
    account.hangOnLoad = false;
    // The tool started afresh, and keeps what it shows.
    await repo.save(id, { chart: ["C"], bpm: 70, loop: false });
    await repo.flush();
    expect(account.data.get(id)).toEqual(mine);
    // A change made in it goes into the setup, and nothing else.
    await repo.save(id, { chart: ["C"], bpm: 80, loop: false });
    await repo.flush();
    expect(account.data.get(id)).toEqual({ ...mine, bpm: 80 });

    // The same when both wait for the connection, and the page is closed before it comes.
    account.data.set(id, mine);
    store.map.clear();
    account.online = false;
    const offline = new OfflineFirstProgressRepository(account, "uid1", {
      store,
      loadTimeoutMs: 20,
    });
    await expect(offline.load(id)).rejects.toThrow();
    await offline.save(id, { chart: ["C"], bpm: 70, loop: false });
    await offline.save(id, { chart: ["C"], bpm: 82, loop: false });
    await settle();
    account.reconnect();
    const next = new OfflineFirstProgressRepository(account, "uid1", { store });
    await next.flush();
    expect(account.data.get(id)).toEqual({ ...mine, bpm: 82 });

    // One that opened is still replaced whole.
    await next.load(id);
    await next.save(id, { chart: ["G"] });
    await next.flush();
    expect(account.data.get(id)).toEqual({ chart: ["G"] });
  });

  it("keeps each account's progress apart", async () => {
    const { account, store } = setup();
    const one = new OfflineFirstProgressRepository(account, "one", { store });
    const two = new OfflineFirstProgressRepository(account, "two", { store });
    account.online = false;
    await one.save("t", "mine");
    expect(two.pendingCount()).toBe(0);
    expect(await two.load("t")).toBeNull();
  });
});

describe("signing in again on the same page", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends what this account saved here before it signed out", async () => {
    vi.stubGlobal("localStorage", new MapStore());
    const account = new FakeAccount();
    account.save = async () => Promise.reject(new Error("no connection"));
    await offlineFirstProgress(account, "again").save("t", { best: 4 });
    await settle();
    // Signed out, connected, and signed in again.
    account.save = FakeAccount.prototype.save.bind(account);
    offlineFirstProgress(account, "again");
    await settle();
    expect(account.data.get("t")).toEqual({ best: 4 });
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
