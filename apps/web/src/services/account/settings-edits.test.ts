import { afterEach, expect, it, vi } from "vitest";
import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import { SettingsSync } from "../../app/settings/settings-sync";
import { SettingsWithEdits, type AccountSettings } from "./settings-edits";
import { pickSettings } from "./user-settings";

/** The account as Firestore gives it: with no connection a write is queued, and a step in one go fails. */
class Account implements AccountSettings {
  stored: UserSettings | null = parseUserSettings({ hiddenTips: ["home"] });
  writes: (readonly string[] | undefined)[] = [];
  async load() {
    return this.stored;
  }
  async save(
    settings: UserSettings,
    changed?: readonly (keyof UserSettings)[],
  ) {
    this.writes.push(changed);
    this.stored = changed
      ? { ...this.stored!, ...pickSettings(settings, changed) }
      : settings;
  }
  async change(change: (stored: UserSettings | null) => Partial<UserSettings>) {
    if (navigator.onLine === false) throw new Error("unavailable");
    this.stored = { ...this.stored!, ...change(this.stored) };
  }
  async clear() {
    this.stored = null;
  }
}

function device(account: Account, kept = new Map<string, string>()) {
  const store = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
  const repository = new SettingsWithEdits(account, "u", store, 20);
  const sync = new SettingsSync({
    repository,
    fallback: async () => null,
    defaults: () => parseUserSettings({}),
    initial: parseUserSettings({}),
    onChange: () => {},
  });
  const change = async (to: Partial<UserSettings>) => {
    sync.update(to);
    await sync.save();
  };
  return { repository, sync, change, kept };
}
const online = (onLine: boolean) => vi.stubGlobal("navigator", { onLine });
afterEach(() => vi.unstubAllGlobals());

it("lists changed offline are laid over what another device changed meanwhile", async () => {
  const account = new Account();
  const phone = device(account);
  await phone.sync.load();
  online(false);
  await phone.change({ hiddenTips: ["home", "files"] });
  await phone.change({ betaFeatures: ["lessons"], defaultTempo: 90 });
  await phone.change({ hiddenTips: ["home", "files", "tools"] });
  // The tempo is Firestore's to keep; the lists wait here, also over a reload.
  expect(account.writes).toEqual([["defaultTempo"]]);
  const reloaded = device(account, phone.kept);
  expect((await reloaded.repository.load())!.hiddenTips).toEqual([
    "home",
    "files",
    "tools",
  ]);

  account.stored = {
    ...account.stored!,
    hiddenTips: ["home", "laptop"],
    betaFeatures: ["calendar"],
  };
  online(true);
  await reloaded.repository.flush();
  expect(account.stored).toMatchObject({
    hiddenTips: ["home", "laptop", "files", "tools"],
    betaFeatures: ["calendar", "lessons"],
    defaultTempo: 90,
  });
  expect(reloaded.repository.hasKept).toBe(false);
});

it("online, a change goes at once and nothing waits", async () => {
  const account = new Account();
  const { sync, change, repository } = device(account);
  await sync.load();
  await change({ hiddenTips: ["home", "files"] });
  expect(account.stored?.hiddenTips).toEqual(["home", "files"]);
  expect(repository.hasKept).toBe(false);
});

it("a change made while the one before is being sent goes next", async () => {
  const account = new Account();
  const { sync, change, repository } = device(account);
  await sync.load();
  let answer = () => {};
  const send = account.change.bind(account);
  vi.spyOn(account, "change").mockImplementationOnce(async (make) => {
    await send(make);
    await new Promise<void>((resolve) => (answer = resolve));
  });
  await change({ hiddenTips: ["home", "files"] });
  online(false);
  await change({ hiddenTips: ["home"] });
  answer();
  await new Promise((resolve) => setTimeout(resolve, 0));
  online(true);
  await repository.flush();
  expect(account.stored?.hiddenTips).toEqual(["home"]);
  expect(repository.hasKept).toBe(false);
});

it("with no room on the device, the account's storage keeps the change", async () => {
  const account = new Account();
  const full = {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {
      throw new DOMException("full", "QuotaExceededError");
    },
  };
  await new SettingsWithEdits(account, "u", full).save(
    parseUserSettings({ hiddenTips: ["files"] }),
    ["hiddenTips"],
    { hiddenTips: [] },
  );
  expect(account.writes).toEqual([["hiddenTips"]]);
});
