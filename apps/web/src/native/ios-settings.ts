/**
 * Settings › Practice Lab in the iPhone's Settings app, kept in step with Settings in the app
 * (docs/features/app/ios-settings.md). The rows there are UserDefaults values (Settings.bundle, written by
 * apps/mobile/scripts/ios-settings-bundle.mjs), plus the Language row iOS adds itself (AppleLanguages in
 * the app's own defaults). NativeSettingsPlugin.swift reads and writes them.
 *
 * Which side wins: the last values both sides agreed on are kept natively (SYNCED_KEY). A row that differs
 * from them was changed in the Settings app, and the app takes it; otherwise the app's setting is written
 * to the row. It runs on launch, when the app comes back to the front, and after each change in the app.
 * Changing the language in the Settings app restarts the app, so the launch sync picks it up.
 *
 * Only the app's build loads this (IS_NATIVE, through a dynamic import in app/settings/settings.tsx), so the
 * website never ships the plugin. A build without the plugin (Android, older iPhone builds) stops quietly.
 */
import {
  BETA_FEATURES,
  LANGUAGES,
  PREFERRED_SOUNDS,
  THEME_MODES,
  type BetaFeature,
  type LanguageChoice,
  type UserSettings,
} from "@practice-lab/protocol";
import { registerPlugin } from "@capacitor/core";
import { matchLanguage } from "../i18n/translate";

/** What UserDefaults holds: null removes the key. */
export type NativeValue = string | boolean | number | string[] | null;

export interface NativeSettingsPlugin {
  /** Each managed key set in the app's own defaults; absent keys are left out. */
  read(): Promise<{ values: Record<string, unknown> }>;
  write(options: { values: Record<string, NativeValue> }): Promise<void>;
}

/** The values both sides last agreed on, by row key, as JSON. */
export const SYNCED_KEY = "practiceLab.syncedSettings";

/** The iPhone's name for each language (the .lproj folders): Brazilian Portuguese is pt-BR. */
const LANGUAGE_TAG: Record<(typeof LANGUAGES)[number], string> = {
  en: "en",
  es: "es",
  pt: "pt-BR",
  fr: "fr",
  de: "de",
  ja: "ja",
};

type Value = string | boolean;

interface Field {
  /** The UserDefaults key (Settings.bundle's Key). */
  key: string;
  /** The app's setting as the row's value. */
  get(settings: UserSettings): Value;
  /** The row's value as a change to the app's settings. */
  set(value: Value, settings: UserSettings): Partial<UserSettings>;
  /** A stored value, or undefined when it isn't one the row can hold. */
  parse(raw: unknown): Value | undefined;
  /** The value to store. */
  raw(value: Value): NativeValue;
  /** What an absent key means once the two have synced (most rows: nothing; Language: the phone's). */
  absent?: Value;
}

function choice<K extends keyof UserSettings>(
  key: K,
  options: readonly string[],
  /** The row's "" (Each tool's own) is null in the app. */
  nullable: boolean,
): Field {
  return {
    key,
    get: (settings) => (settings[key] as string | null) ?? "",
    set: (value) =>
      ({
        [key]: nullable && value === "" ? null : value,
      }) as Partial<UserSettings>,
    parse: (raw) =>
      typeof raw === "string" &&
      (options.includes(raw) || (nullable && raw === ""))
        ? raw
        : undefined,
    raw: (value) => value,
  };
}

function toggle(key: "compactLibrary" | "pageTips"): Field {
  return {
    key,
    get: (settings) => settings[key],
    set: (value) => ({ [key]: value === true }),
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
    raw: (value) => value,
  };
}

function beta(key: string, name: BetaFeature): Field {
  return {
    key,
    get: (settings) => settings.betaFeatures.includes(name),
    // Keeps the others, website-only ones included, in BETA_FEATURES order.
    set: (value, settings) => ({
      betaFeatures: BETA_FEATURES.filter((feature) =>
        feature === name
          ? value === true
          : settings.betaFeatures.includes(feature),
      ),
    }),
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
    raw: (value) => value,
  };
}

/** The rows, in Settings.bundle's order, then Language. */
export const FIELDS: readonly Field[] = [
  {
    key: "defaultTempo",
    get: (settings) =>
      settings.defaultTempo === null ? "" : String(settings.defaultTempo),
    set: (value) => ({ defaultTempo: value === "" ? null : Number(value) }),
    // A typed number, kept within the app's 40–300; empty is each tool's own.
    parse: (raw) => {
      if (typeof raw !== "string" && typeof raw !== "number") return undefined;
      const text = String(raw).trim();
      if (text === "") return "";
      if (!/^\d{1,4}$/.test(text)) return undefined;
      return String(Math.min(300, Math.max(40, Number(text))));
    },
    raw: (value) => value,
  },
  choice("clef", ["treble", "bass"], true),
  choice("sound", PREFERRED_SOUNDS, true),
  choice("timerMode", ["count-down", "count-up"], false),
  choice("theme", THEME_MODES, false),
  toggle("compactLibrary"),
  toggle("pageTips"),
  beta("betaLessons", "lessons"),
  beta("betaVideos", "videos"),
  beta("betaCalendar", "calendar"),
  {
    key: "AppleLanguages",
    get: (settings) => settings.language,
    set: (value) => ({ language: value as LanguageChoice }),
    // iOS keeps a list, most wanted first; the app is in the first.
    parse: (raw) => {
      if (!Array.isArray(raw)) return undefined;
      const first = raw.find((tag): tag is string => typeof tag === "string");
      return first === undefined ? "auto" : matchLanguage([first]);
    },
    raw: (value) =>
      value === "auto"
        ? null
        : [LANGUAGE_TAG[value as (typeof LANGUAGES)[number]] ?? "en"],
    absent: "auto",
  },
];

function parseSynced(raw: unknown): Record<string, Value> | null {
  if (typeof raw !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, Value>)
      : null;
  } catch {
    return null;
  }
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export interface Merge {
  /** Rows changed in the Settings app, as a change to the app's settings; null when none. */
  change: Partial<UserSettings> | null;
  /** Keys to store natively (rows that differ from the app, and the agreed values). */
  write: Record<string, NativeValue>;
}

/**
 * One sync: the app's settings against what the Settings app holds. A row wins when it differs from both
 * the agreed value and the app (it was changed in the Settings app); otherwise the app's value is written.
 * The first time (nothing agreed yet), only a row someone actually set wins: Settings.bundle's defaults
 * aren't stored until a row is changed, and no AppleLanguages means the phone's language.
 */
export function mergeSettings(
  settings: UserSettings,
  stored: Record<string, unknown>,
): Merge {
  const synced = parseSynced(stored[SYNCED_KEY]);
  let next = settings;
  const change: Partial<UserSettings> = {};
  const write: Record<string, NativeValue> = {};
  const agreed: Record<string, Value> = {};
  for (const field of FIELDS) {
    const raw = stored[field.key];
    const here = field.get(settings);
    const there =
      raw === undefined
        ? synced
          ? field.absent
          : undefined
        : field.parse(raw);
    let value = here;
    if (
      there !== undefined &&
      !same(there, synced?.[field.key]) &&
      !same(there, here)
    ) {
      value = there;
      const part = field.set(there, next);
      Object.assign(change, part);
      next = { ...next, ...part };
    }
    agreed[field.key] = value;
    if (!same(raw, field.raw(value))) write[field.key] = field.raw(value);
  }
  if (!same(synced, agreed)) write[SYNCED_KEY] = JSON.stringify(agreed);
  return { change: Object.keys(change).length ? change : null, write };
}

export interface SyncOptions {
  /** The app's settings once they've loaded, else null (nothing to sync yet). */
  current(): UserSettings | null;
  update(change: Partial<UserSettings>): void;
  plugin?: NativeSettingsPlugin;
}

export interface SettingsSync {
  /** Syncs now, or right after the sync under way. */
  sync(): Promise<void>;
  /** No more syncs (the plugin is missing, or the app is closing). */
  stop(): void;
}

/** Syncs on demand, one at a time. A missing plugin stops it for good, without a word. */
export function nativeSettingsSync(options: SyncOptions): SettingsSync {
  const plugin =
    options.plugin ?? registerPlugin<NativeSettingsPlugin>("NativeSettings");
  let stopped = false;
  let running: Promise<void> | null = null;
  let again = false;

  async function once(): Promise<void> {
    if (!options.current()) return;
    const { values } = await plugin.read();
    const settings = options.current();
    if (!settings || stopped) return;
    const { change, write } = mergeSettings(settings, values ?? {});
    if (change) options.update(change);
    if (Object.keys(write).length) await plugin.write({ values: write });
  }

  async function loop(): Promise<void> {
    do {
      again = false;
      try {
        await once();
      } catch (error) {
        // No plugin in this build (Android, an older iPhone build): stop for good. Anything else waits
        // for the next sync.
        if ((error as { code?: unknown } | null)?.code === "UNIMPLEMENTED")
          stopped = true;
      }
    } while (again && !stopped);
    running = null;
  }

  return {
    sync() {
      if (stopped) return Promise.resolve();
      if (running) {
        again = true;
        return running;
      }
      running = loop();
      return running;
    },
    stop() {
      stopped = true;
    },
  };
}

/**
 * Starts the sync for the app's page: now (once settings load, through `sync` from settings.tsx) and
 * whenever the app comes back to the front, which is when a change made in the Settings app shows.
 */
export function startNativeSettingsSync(options: SyncOptions): SettingsSync {
  const sync = nativeSettingsSync(options);
  let removed = false;
  let remove: (() => void) | null = null;
  void import("@capacitor/app")
    .then(({ App }) => App.addListener("resume", () => void sync.sync()))
    .then((handle) => {
      if (removed) void handle.remove();
      else remove = () => void handle.remove();
    })
    .catch(() => {});
  return {
    sync: () => sync.sync(),
    stop() {
      removed = true;
      sync.stop();
      remove?.();
    },
  };
}
