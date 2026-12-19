import { describe, expect, it } from "vitest";
import {
  DEFAULT_USER_SETTINGS,
  parseUserSettings,
  type UserSettings,
} from "@practice-lab/protocol";
import type { SettingsRepository } from "../services/user-settings";
import { SettingsSync } from "./settings-sync";

class FlakySettings implements SettingsRepository {
  stored: UserSettings | null;
  failReads = 0;
  failWrites = false;
  saves: UserSettings[] = [];
  constructor(stored: UserSettings | null) {
    this.stored = stored;
  }
  async load() {
    if (this.failReads > 0) {
      this.failReads -= 1;
      throw new Error("offline");
    }
    return this.stored;
  }
  async save(settings: UserSettings) {
    if (this.failWrites) throw new DOMException("full", "QuotaExceededError");
    this.saves.push(settings);
    this.stored = settings;
  }
  async clear() {
    this.stored = null;
  }
}

const account = parseUserSettings({
  instrument: "cello",
  defaultTempo: 72,
  theme: "dark",
});
const thisDevice = parseUserSettings({ instrument: "kazoo", theme: "light" });

function make(repository: SettingsRepository) {
  const shown: UserSettings[] = [];
  const sync = new SettingsSync({
    repository,
    fallback: async () => thisDevice,
    defaults: () => DEFAULT_USER_SETTINGS,
    initial: DEFAULT_USER_SETTINGS,
    onChange: (next) => shown.push(next),
  });
  return { sync, shown };
}

describe("SettingsSync (D-2: never write after a failed read)", () => {
  it("reads the account's settings and saves changes to them", async () => {
    const repo = new FlakySettings(account);
    const { sync } = make(repo);
    expect(await sync.load()).toBe(true);
    expect(sync.settings.instrument).toBe("cello");
    sync.update({ defaultTempo: 90 });
    await sync.save();
    expect(repo.stored).toMatchObject({
      instrument: "cello",
      defaultTempo: 90,
    });
  });

  it("a new account starts from this device's settings", async () => {
    const repo = new FlakySettings(null);
    const { sync } = make(repo);
    await sync.load();
    expect(sync.settings.instrument).toBe("kazoo");
  });

  it("after a failed read, a change never puts this device's settings over the account's", async () => {
    const repo = new FlakySettings(account);
    repo.failReads = 2;
    const { sync } = make(repo);
    expect(await sync.load()).toBe(false);
    expect(sync.writable).toBe(false);
    // The page still works, on this device's settings.
    expect(sync.settings.instrument).toBe("kazoo");
    sync.update({ defaultTempo: 100 });
    await sync.save(); // reads again, fails again: nothing written
    expect(repo.saves).toEqual([]);
    expect(repo.stored).toEqual(account);

    // The next save reads again; it works, so only the change is laid over the account's settings.
    sync.update({ defaultTempo: 110 });
    await sync.save();
    expect(sync.writable).toBe(true);
    expect(repo.saves).toHaveLength(1);
    expect(repo.stored).toMatchObject({
      instrument: "cello",
      theme: "dark",
      defaultTempo: 110,
    });
    expect(sync.settings.instrument).toBe("cello");
  });

  it("a refresh after the failed read sees the account's settings untouched", async () => {
    const repo = new FlakySettings(account);
    repo.failReads = 1;
    const first = make(repo).sync;
    await first.load();
    first.update({ instrument: "kazoo" });
    first.dispose(); // the page is reloaded before any read works
    const second = make(repo).sync;
    await second.load();
    expect(second.settings.instrument).toBe("cello");
  });

  it("an account switch: the old account's sync stops reading into the page and saving", async () => {
    const a = new FlakySettings(account);
    const b = new FlakySettings(parseUserSettings({ instrument: "drums" }));
    const old = make(a).sync;
    await old.load();
    old.update({ defaultTempo: 60 });
    await old.save(); // the change made before the switch goes to account A
    old.dispose();
    const next = make(b).sync;
    await next.load();
    old.update({ defaultTempo: 61 });
    await old.save();
    expect(a.stored?.defaultTempo).toBe(60);
    expect(b.saves).toEqual([]);
    expect(next.settings.instrument).toBe("drums");
  });

  it("a full store (quota error) on save doesn't throw", async () => {
    const repo = new FlakySettings(account);
    const { sync } = make(repo);
    await sync.load();
    repo.failWrites = true;
    sync.update({ defaultTempo: 95 });
    await expect(sync.save()).resolves.toBeUndefined();
    expect(sync.settings.defaultTempo).toBe(95);
  });
});
