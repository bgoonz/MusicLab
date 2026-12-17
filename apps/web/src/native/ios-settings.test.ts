import {
  DEFAULT_USER_SETTINGS,
  type UserSettings,
} from "@practice-lab/protocol";
import { describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));

const { FIELDS, SYNCED_KEY, mergeSettings, nativeSettingsSync } =
  await import("./ios-settings");

const settings = (change: Partial<UserSettings> = {}): UserSettings => ({
  ...DEFAULT_USER_SETTINGS,
  ...change,
});

/** What a first sync stores for these settings, as the Settings app would then hold it. */
function storedAfterSync(app: UserSettings): Record<string, unknown> {
  const { write } = mergeSettings(app, {});
  return Object.fromEntries(
    Object.entries(write).filter(([, value]) => value !== null),
  );
}

describe("Settings › Practice Lab ↔ Settings in the app (merge)", () => {
  it("first sync: writes every row from the app and leaves the language to the phone", () => {
    const { change, write } = mergeSettings(
      settings({ defaultTempo: 96, theme: "dark", betaFeatures: ["calendar"] }),
      {},
    );
    expect(change).toBeNull();
    expect(write).toMatchObject({
      defaultTempo: "96",
      clef: "",
      sound: "",
      timerMode: "count-down",
      theme: "dark",
      compactLibrary: false,
      pageTips: true,
      betaLessons: false,
      betaVideos: false,
      betaCalendar: true,
    });
    // "auto" is no AppleLanguages at all, so nothing to write.
    expect(write).not.toHaveProperty("AppleLanguages");
    expect(JSON.parse(write[SYNCED_KEY] as string)).toMatchObject({
      AppleLanguages: "auto",
      defaultTempo: "96",
    });
  });

  it("first sync: a language the website chose is written to the Language row", () => {
    const { change, write } = mergeSettings(settings({ language: "pt" }), {});
    expect(change).toBeNull();
    expect(write.AppleLanguages).toEqual(["pt-BR"]);
  });

  it("first sync: a row someone set in the Settings app before opening the app wins", () => {
    const { change } = mergeSettings(settings({ language: "en" }), {
      AppleLanguages: ["de"],
      theme: "light",
    });
    expect(change).toEqual({ language: "de", theme: "light" });
  });

  it("in step: nothing to change and nothing to write", () => {
    const app = settings({ clef: "bass", sound: "organ", language: "ja" });
    const stored = storedAfterSync(app);
    expect(mergeSettings(app, stored)).toEqual({ change: null, write: {} });
  });

  it("a row changed in the Settings app changes the app", () => {
    const app = settings({
      defaultTempo: null,
      betaFeatures: ["live", "calendar"],
    });
    const stored = {
      ...storedAfterSync(app),
      defaultTempo: "120",
      clef: "treble",
      sound: "flute",
      timerMode: "count-up",
      theme: "dark",
      compactLibrary: true,
      pageTips: false,
      betaLessons: true,
      betaCalendar: false,
    };
    const { change, write } = mergeSettings(app, stored);
    expect(change).toEqual({
      defaultTempo: 120,
      clef: "treble",
      sound: "flute",
      timerMode: "count-up",
      theme: "dark",
      compactLibrary: true,
      pageTips: false,
      // The website-only beta stays on; order follows BETA_FEATURES.
      betaFeatures: ["lessons", "live"],
    });
    expect(Object.keys(write)).toEqual([SYNCED_KEY]);
  });

  it("a change made in the app is written to the Settings app", () => {
    const before = settings({ theme: "system", defaultTempo: 80 });
    const stored = storedAfterSync(before);
    const { change, write } = mergeSettings(
      settings({ theme: "light", defaultTempo: null, language: "fr" }),
      stored,
    );
    expect(change).toBeNull();
    expect(write).toMatchObject({
      theme: "light",
      defaultTempo: "",
      AppleLanguages: ["fr"],
    });
  });

  it('the Language row: a new language changes the app, and back to the phone\'s is "auto"', () => {
    const app = settings({ language: "es" });
    const stored = storedAfterSync(app);
    expect(stored.AppleLanguages).toEqual(["es"]);
    expect(
      mergeSettings(app, { ...stored, AppleLanguages: ["ja", "en"] }).change,
    ).toEqual({ language: "ja" });
    const { AppleLanguages: _, ...cleared } = stored;
    expect(mergeSettings(app, cleared).change).toEqual({ language: "auto" });
  });

  it("choosing the phone's language in the app removes the Language row's choice", () => {
    const stored = storedAfterSync(settings({ language: "de" }));
    const { write } = mergeSettings(settings({ language: "auto" }), stored);
    expect(write.AppleLanguages).toBeNull();
  });

  it("a typed tempo is kept within 40–300, and anything else is put back", () => {
    const app = settings({ defaultTempo: 100 });
    const stored = storedAfterSync(app);
    const high = mergeSettings(app, { ...stored, defaultTempo: "999" });
    expect(high.change).toEqual({ defaultTempo: 300 });
    expect(high.write.defaultTempo).toBe("300");
    const low = mergeSettings(app, { ...stored, defaultTempo: " 12 " });
    expect(low.change).toEqual({ defaultTempo: 40 });
    const junk = mergeSettings(app, { ...stored, defaultTempo: "fast" });
    expect(junk.change).toBeNull();
    expect(junk.write.defaultTempo).toBe("100");
    const empty = mergeSettings(app, { ...stored, defaultTempo: "" });
    expect(empty.change).toEqual({ defaultTempo: null });
  });

  it("values the rows can't hold are put back from the app", () => {
    const app = settings({ theme: "dark", pageTips: true });
    const stored = storedAfterSync(app);
    const { change, write } = mergeSettings(app, {
      ...stored,
      theme: "neon",
      pageTips: "yes",
      sound: "kazoo",
    });
    expect(change).toBeNull();
    expect(write).toMatchObject({ theme: "dark", pageTips: true, sound: "" });
  });

  it("a damaged agreed record is treated as a first sync", () => {
    const { change, write } = mergeSettings(settings({ theme: "dark" }), {
      [SYNCED_KEY]: "{oops",
      theme: "light",
    });
    expect(change).toEqual({ theme: "light" });
    expect(write[SYNCED_KEY]).toBeDefined();
  });

  it("covers every row of Settings.bundle and the Language row", () => {
    expect(FIELDS.map((field) => field.key)).toEqual([
      "defaultTempo",
      "clef",
      "sound",
      "timerMode",
      "theme",
      "compactLibrary",
      "pageTips",
      "betaLessons",
      "betaVideos",
      "betaCalendar",
      "AppleLanguages",
    ]);
  });
});

describe("the sync runner", () => {
  function fakePlugin(initial: Record<string, unknown> = {}) {
    const store: Record<string, unknown> = { ...initial };
    return {
      store,
      read: vi.fn(async () => ({ values: { ...store } })),
      write: vi.fn(async ({ values }: { values: Record<string, unknown> }) => {
        for (const [key, value] of Object.entries(values))
          if (value === null) delete store[key];
          else store[key] = value;
      }),
    };
  }

  it("waits for the settings, then syncs both ways and settles", async () => {
    let app: UserSettings | null = null;
    const plugin = fakePlugin({ theme: "dark" });
    const update = vi.fn((change: Partial<UserSettings>) => {
      app = { ...app!, ...change };
    });
    const sync = nativeSettingsSync({ current: () => app, update, plugin });
    await sync.sync();
    expect(plugin.read).not.toHaveBeenCalled();

    app = settings({ language: "de" });
    await sync.sync();
    expect(update).toHaveBeenCalledWith({ theme: "dark" });
    expect(plugin.store.AppleLanguages).toEqual(["de"]);

    // In step now: a second sync writes nothing.
    plugin.write.mockClear();
    await sync.sync();
    expect(plugin.write).not.toHaveBeenCalled();

    // A change in the app goes to the Settings app.
    app = { ...app!, compactLibrary: true };
    await sync.sync();
    expect(plugin.store.compactLibrary).toBe(true);
  });

  it("runs one sync at a time and once more for calls made meanwhile", async () => {
    const plugin = fakePlugin();
    const app = settings();
    const sync = nativeSettingsSync({
      current: () => app,
      update: () => {},
      plugin,
    });
    await Promise.all([sync.sync(), sync.sync(), sync.sync()]);
    expect(plugin.read).toHaveBeenCalledTimes(2);
  });

  it("stops quietly in a build without the plugin", async () => {
    const read = vi.fn(async () => {
      throw Object.assign(new Error("not implemented"), {
        code: "UNIMPLEMENTED",
      });
    });
    const sync = nativeSettingsSync({
      current: () => settings(),
      update: () => {},
      plugin: { read, write: async () => {} },
    });
    await sync.sync();
    await sync.sync();
    expect(read).toHaveBeenCalledTimes(1);
  });
});
