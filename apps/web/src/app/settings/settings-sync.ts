import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import type { SettingsRepository } from "../../services/account/user-settings";

/**
 * One account's settings on this device (SettingsProvider makes one per repository, so a change made
 * just before an account switch is saved to the account it was made in, never the next one).
 *
 * D-2, pass 3: when the stored settings can't be read (offline, a blocked store), nothing is written
 * back. The page runs on this device's settings, and every change made meanwhile is remembered; the
 * next save reads again first, and once that works the changes are laid over what the account has, so a
 * failed read can never put this device's settings over the account's.
 *
 * A save writes only the fields changed here, so another tab's or device's changes to the rest stay.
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
  /** Who was blocked here before the first unsaved change to that list. */
  #blockedBefore: UserSettings["blockedPeople"] = [];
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
    if (this.#unsaved.blockedPeople)
      this.#unsaved.blockedPeople = this.#blockedOver(base.blockedPeople);
    this.#set(
      changed ? parseUserSettings({ ...base, ...this.#unsaved }) : base,
    );
    // Changes made while the read had failed go to the account now.
    if (changed) await this.#store();
    return true;
  }

  /** The account's list with the people blocked and unblocked here meanwhile: laid over whole, others would be lost. */
  #blockedOver(stored: UserSettings["blockedPeople"]) {
    const has = (list: UserSettings["blockedPeople"], uid: string) =>
      list.some((p) => p.uid === uid);
    const before = this.#blockedBefore;
    const now = this.#unsaved.blockedPeople ?? before;
    return [
      ...stored.filter((p) => !has(before, p.uid) || has(now, p.uid)),
      ...now.filter((p) => !has(before, p.uid) && !has(stored, p.uid)),
    ].slice(-500);
  }

  /** Write the changed fields (every field when nothing is stored yet); a failed write keeps them for the next. */
  async #store(): Promise<void> {
    const changes = this.#unsaved;
    const whole = !this.#stored;
    const keys = Object.keys(changes) as (keyof UserSettings)[];
    if (!whole && keys.length === 0) return;
    this.#unsaved = {};
    this.#stored = true;
    try {
      await this.#repository.save(this.#latest, whole ? undefined : keys);
    } catch {
      this.#unsaved = { ...changes, ...this.#unsaved };
      if (whole) this.#stored = false;
    }
  }

  /** Apply a change on screen at once; `save()` stores it. */
  update(change: Partial<UserSettings>): UserSettings {
    if (change.blockedPeople && !this.#unsaved.blockedPeople)
      this.#blockedBefore = this.#latest.blockedPeople;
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
    await this.#store();
  }

  /** This account is no longer the one shown: nothing more is read into the page or saved. */
  dispose() {
    this.#disposed = true;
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
