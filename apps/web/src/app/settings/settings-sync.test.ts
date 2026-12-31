import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_USER_SETTINGS,
  parseUserSettings,
  type UserSettings,
} from "@practice-lab/protocol";
import {
  LocalSettingsRepository,
  type SettingsRepository,
} from "../../services/account/user-settings";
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

describe("two tabs or devices on one account", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Settings as the account keeps them: a save that names its fields writes only those. */
  class SharedSettings extends FlakySettings {
    fields: (readonly (keyof UserSettings)[] | undefined)[] = [];
    override async save(
      settings: UserSettings,
      changed?: readonly (keyof UserSettings)[],
    ) {
      this.fields.push(changed);
      const only = Object.fromEntries(
        (changed ?? []).map((key) => [key, settings[key]]),
      );
      await super.save(
        changed ? { ...settings, ...this.stored, ...only } : settings,
      );
    }
  }

  it("a change in one leaves what the other changed", async () => {
    const repo = new SharedSettings(account);
    const laptop = make(repo).sync;
    const phone = make(repo).sync;
    await laptop.load();
    await phone.load();
    const blockedPeople = [{ uid: "u1", name: "Pat" }];
    laptop.update({ language: "de", blockedPeople });
    await laptop.save();
    phone.update({ defaultTempo: 90 });
    await phone.save();
    expect(repo.stored).toMatchObject({
      language: "de",
      blockedPeople,
      defaultTempo: 90,
    });
    expect(repo.fields).toEqual([
      ["language", "blockedPeople"],
      ["defaultTempo"],
    ]);
  });

  it("one entry changed in a list or map leaves the entries another device changed (R10-5-3)", async () => {
    const repo = new SharedSettings({
      ...account,
      instrumentSounds: { bass: "set-b" },
      hiddenTips: ["home"],
    });
    const laptop = make(repo).sync;
    const { sync: phone, shown } = make(repo);
    await laptop.load();
    await phone.load();
    laptop.update({
      instrumentSounds: { piano: "set-p" }, // The bass back to its default.
      betaFeatures: ["calendar"],
      hiddenTips: ["home", "tools"],
    });
    await laptop.save();
    phone.update({ instrumentSounds: { bass: "set-b", guitar: "set-g" } });
    phone.update({ betaFeatures: ["lessons"] });
    phone.update({ hiddenTips: ["home", "files"] });
    await phone.save();
    const all = {
      instrumentSounds: { piano: "set-p", guitar: "set-g" },
      betaFeatures: ["lessons", "calendar"],
      hiddenTips: ["home", "tools", "files"],
    };
    expect(repo.stored).toMatchObject(all);
    expect(shown.at(-1)).toMatchObject(all);
    // Taken out again here, and every tip asked for again.
    phone.update({ betaFeatures: ["calendar"], hiddenTips: [] });
    await phone.save();
    expect(repo.stored).toMatchObject({
      betaFeatures: ["calendar"],
      hiddenTips: [],
    });
  });

  it("a page that closes while its save is reading writes at once", async () => {
    const repo = new SharedSettings(account);
    const { sync } = make(repo);
    await sync.load();
    vi.spyOn(repo, "load").mockReturnValue(new Promise(() => {}));
    sync.update({ betaFeatures: ["lessons"] });
    const saved = sync.save();
    expect(repo.fields).toEqual([]);
    sync.dispose();
    await saved;
    expect(repo.stored?.betaFeatures).toEqual(["lessons"]);
  });

  it("writes everything the first time, and sends a failed change again with the next", async () => {
    const repo = new SharedSettings(null);
    const { sync } = make(repo);
    await sync.load();
    sync.update({ theme: "dark" });
    await sync.save();
    expect(repo.fields).toEqual([undefined]);
    expect(repo.stored).toMatchObject({ instrument: "kazoo", theme: "dark" });
    repo.failWrites = true;
    sync.update({ language: "fr" });
    await sync.save();
    repo.failWrites = false;
    sync.update({ defaultTempo: 80 });
    await sync.save();
    expect(repo.fields.at(-1)).toEqual(["language", "defaultTempo"]);
    expect(repo.stored).toMatchObject({ language: "fr", defaultTempo: 80 });
  });

  it("two guest tabs keep each other's changes", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    });
    await new LocalSettingsRepository().save(account);
    const one = make(new LocalSettingsRepository()).sync;
    const two = make(new LocalSettingsRepository()).sync;
    await one.load();
    await two.load();
    one.update({ language: "de" });
    await one.save();
    two.update({ defaultTempo: 90 });
    await two.save();
    expect(await new LocalSettingsRepository().load()).toMatchObject({
      instrument: "cello",
      language: "de",
      defaultTempo: 90,
    });
  });
});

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

  it("after a failed read, blocking and unblocking someone leaves who else the account has blocked", async () => {
    const person = (uid: string) => ({ uid, name: uid });
    const both = [person("a"), person("b")];
    const repo = new FlakySettings({ ...account, blockedPeople: both });
    repo.failReads = 1;
    const sync = new SettingsSync({
      repository: repo,
      fallback: async () => ({ ...thisDevice, blockedPeople: [person("a")] }),
      defaults: () => thisDevice,
      onChange: () => {},
      initial: thisDevice,
    });
    await sync.load();
    sync.update({ blockedPeople: [person("a"), person("c")] });
    sync.update({ blockedPeople: [person("c")] });
    await sync.save();
    expect(repo.stored?.blockedPeople).toEqual([person("b"), person("c")]);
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
