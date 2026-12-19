import { parseUserSettings, type UserSettings } from "@practice-lab/protocol";
import type { SettingsRepository } from "../services/user-settings";

/**
 * One account's settings on this device (SettingsProvider makes one per repository, so a change made
 * just before an account switch is saved to the account it was made in, never the next one).
 *
 * D-2, pass 3: when the stored settings can't be read (offline, a blocked store), nothing is written
 * back. The page runs on this device's settings, and every change made meanwhile is remembered; the
 * next save reads again first, and once that works the changes are laid over what the account has, so a
 * failed read can never put this device's settings over the account's.
 */
export class SettingsSync {
  readonly #repository: SettingsRepository;
  readonly #fallback: () => Promise<UserSettings | null>;
  readonly #defaults: () => UserSettings;
  readonly #onChange: (settings: UserSettings) => void;
  #latest: UserSettings;
  /** True once the stored settings were read (or there were none): saving is safe. */
  #readOk = false;
  /** The changes made while the read had failed, to lay over the account's once it's read. */
  #unsaved: Partial<UserSettings> = {};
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
    this.#set(
      changed ? parseUserSettings({ ...base, ...this.#unsaved }) : base,
    );
    this.#unsaved = {};
    // Changes made while the read had failed go to the account now.
    if (changed) await this.#repository.save(this.#latest).catch(() => {});
    return true;
  }

  /** Apply a change on screen at once; `save()` stores it. */
  update(change: Partial<UserSettings>): UserSettings {
    this.#latest = parseUserSettings({ ...this.#latest, ...change });
    if (!this.#readOk) this.#unsaved = { ...this.#unsaved, ...change };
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
    await this.#repository.save(this.#latest).catch(() => {});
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
