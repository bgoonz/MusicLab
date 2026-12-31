import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import type { SettingsRepository } from "../../services/account/user-settings";
import { listOver } from "../../services/kept-edits/list-over";
import { readInTime } from "../../services/firestore/queued-write";

/** How long a save waits to hear what another device chose, before it writes what is known here. */
const READ_MS = 2_000;

/** Lists and maps: each is stored whole, so a change of one entry is laid over the stored ones. */
type Collections = Pick<
  UserSettings,
  "blockedPeople" | "betaFeatures" | "hiddenTips" | "instrumentSounds"
>;

/** `now`, changed here from `before`, over what is stored: only the entries changed here differ from that. */
const OVER: {
  [K in keyof Collections]: (
    stored: Collections[K],
    before: Collections[K],
    now: Collections[K],
  ) => Collections[K];
} = {
  blockedPeople: (stored, before, now) =>
    listOver(stored, before, now, (p) => p.uid).slice(-500),
  betaFeatures: (...lists) => listOver(...lists),
  // None left: every tip was asked for again, also those hidden elsewhere.
  hiddenTips: (stored, before, now) =>
    now.length ? listOver(stored, before, now).slice(-60) : [],
  instrumentSounds: (stored, before, now) => {
    const next: Record<string, string | undefined> = { ...stored };
    const [was, is]: Record<string, string | undefined>[] = [before, now];
    for (const id of Object.keys({ ...was, ...is })) {
      if (was![id] === is![id]) continue;
      if (is![id] === undefined) delete next[id];
      else next[id] = is![id];
    }
    return next as Collections["instrumentSounds"];
  },
};
const COLLECTIONS = Object.keys(OVER) as (keyof Collections)[];

/**
 * One account's settings on this device (SettingsProvider makes one per repository, so a change made
 * just before an account switch is saved to the account it was made in, never the next one).
 *
 * D-2, pass 3: when the stored settings can't be read (offline, a blocked store), nothing is written
 * back. The page runs on this device's settings, and every change made meanwhile is remembered; the
 * next save reads again first, and once that works the changes are laid over what the account has, so a
 * failed read can never put this device's settings over the account's.
 *
 * A save writes only the fields changed here, so another tab's or device's changes to the rest stay. Of a list or
 * map (COLLECTIONS) only the entries changed here change: what is stored is read again first.
 */
export class SettingsSync {
  readonly #repository: SettingsRepository;
  readonly #fallback: () => Promise<UserSettings | null>;
  readonly #defaults: () => UserSettings;
  readonly #onChange: (settings: UserSettings) => void;
  #latest: UserSettings;
  /** True once the stored settings were read (or there were none): saving is safe. */
  #readOk = false;
  /** The changes not stored yet; after a failed read, laid over the account's once it's read. */
  #unsaved: Partial<UserSettings> = {};
  /** The lists and maps as they were before their first unsaved change. */
  #before: Partial<Collections> = {};
  /** Ends the waiting of saves that are reading first. */
  readonly #reading = new Set<() => void>();
  /** False while nothing is stored yet: the first save then writes every field. */
  #stored = false;
  #loading: Promise<boolean> | null = null;
  #disposed = false;

  constructor(options: {
    repository: SettingsRepository;
    /** Settings to start from when the repository has none (this device's, for a new account). */
    fallback: () => Promise<UserSettings | null>;
    defaults: () => UserSettings;
    onChange: (settings: UserSettings) => void;
    initial: UserSettings;
  }) {
    this.#repository = options.repository;
    this.#fallback = options.fallback;
    this.#defaults = options.defaults;
    this.#onChange = options.onChange;
    this.#latest = options.initial;
  }

  get settings(): UserSettings {
    return this.#latest;
  }

  /** Whether a save would reach the store (false after a failed read, until a read works). */
  get writable(): boolean {
    return this.#readOk;
  }

  /** Read the stored settings. True when the read worked (or found none). */
  load(): Promise<boolean> {
    this.#loading ??= this.#read().finally(() => {
      this.#loading = null;
    });
    return this.#loading;
  }

  async #read(): Promise<boolean> {
    let stored: UserSettings | null;
    try {
      stored = await this.#repository.load();
    } catch {
      if (this.#disposed) return false;
      // Show something usable, but keep it off the account (never write after a failed read).
      if (!this.#readOk && Object.keys(this.#unsaved).length === 0) {
        const local = await this.#fallback().catch(() => null);
        if (this.#disposed) return false;
        this.#set(local ?? this.#defaults());
      }
      return false;
    }
    if (this.#disposed) return false;
    const base =
      stored ?? (await this.#fallback().catch(() => null)) ?? this.#defaults();
    if (this.#disposed) return false;
    const changed = Object.keys(this.#unsaved).length > 0;
    this.#readOk = true;
    this.#stored = stored !== null;
    this.#layOver(base);
    this.#set(
      changed ? parseUserSettings({ ...base, ...this.#unsaved }) : base,
    );
    // Changes made while the read had failed go to the account now.
    if (changed) await this.#store();
    return true;
  }

  /** The lists and maps changed here become the stored ones with the entries changed here. */
  #layOver(stored: UserSettings) {
    const lay = <K extends keyof Collections>(key: K) => {
      const now = this.#unsaved[key] as Collections[K] | undefined;
      const before = this.#before[key];
      if (!now || !before) return;
      const next = OVER[key](stored[key], before, now);
      this.#unsaved = { ...this.#unsaved, [key]: next };
      // From here on, that is what a further change starts from.
      this.#before = { ...this.#before, [key]: stored[key] };
    };
    COLLECTIONS.forEach(lay);
  }

  /** Another device's entries can be news to this page. Blocking has read them already (community/blocking.tsx). */
  async #readFirst(): Promise<void> {
    const due = COLLECTIONS.some(
      (key) => key !== "blockedPeople" && this.#unsaved[key],
    );
    if (!due || !this.#stored) return;
    const { answer, stop } = readInTime(this.#repository.load(), READ_MS);
    this.#reading.add(stop);
    const stored = await answer;
    this.#reading.delete(stop);
    if (!stored) return;
    this.#layOver(stored);
    const next = parseUserSettings({ ...this.#latest, ...this.#unsaved });
    // For the account it was made in; the page may show another by now.
    if (this.#disposed) this.#latest = next;
    else this.#set(next);
  }

  /** The page is closing: a save that is still reading writes now. */
  hurry() {
    for (const stop of this.#reading) stop();
  }

  /** Write the changed fields (every field when nothing is stored yet); a failed write keeps them for the next. */
  async #store(): Promise<void> {
    const changes = this.#unsaved;
    const before = this.#before;
    const whole = !this.#stored;
    const keys = Object.keys(changes) as (keyof UserSettings)[];
    if (!whole && keys.length === 0) return;
    this.#unsaved = {};
    this.#before = {};
    this.#stored = true;
    try {
      await this.#repository.save(this.#latest, whole ? undefined : keys);
    } catch {
      this.#unsaved = { ...changes, ...this.#unsaved };
      this.#before = { ...this.#before, ...before };
      if (whole) this.#stored = false;
    }
  }

  /** Apply a change on screen at once; `save()` stores it. */
  update(change: Partial<UserSettings>): UserSettings {
    for (const key of COLLECTIONS)
      if (change[key] && !this.#unsaved[key])
        this.#before = { ...this.#before, [key]: this.#latest[key] };
    this.#latest = parseUserSettings({ ...this.#latest, ...change });
    this.#unsaved = { ...this.#unsaved, ...change };
    this.#onChange(this.#latest);
    return this.#latest;
  }

  /** Store the settings, or, after a failed read, read again first (and keep them off the account if that fails). */
  async save(): Promise<void> {
    if (this.#disposed) return;
    if (!this.#readOk) {
      await this.load();
      return;
    }
    await this.#readFirst();
    await this.#store();
  }

  /** This account is no longer the one shown: nothing more is read into the page or saved. */
  dispose() {
    this.#disposed = true;
    this.hurry();
  }

  /** Shown again (a React StrictMode remount). */
  open() {
    this.#disposed = false;
  }

  #set(next: UserSettings) {
    this.#latest = next;
    this.#onChange(next);
  }
}
