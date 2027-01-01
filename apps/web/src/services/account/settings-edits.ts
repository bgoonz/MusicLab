import type { UserSettings } from "@practice-lab/protocol";
import { settingsEditsKey } from "../kept-edits/kept-edits-key";
import { WRITE_WAIT_MS, sentOrQueued } from "../firestore/queued-write";
import {
  SETTINGS_LISTS,
  laySettingsLists,
  type SettingsLists,
} from "./settings-lists";
import type { SettingsRepository } from "./user-settings";

/** An account's settings, which can also be changed from what they are at that moment. */
export interface AccountSettings extends SettingsRepository {
  /** In one step, never queued: with no connection it fails. `change` answers the fields to write. */
  change(
    change: (stored: UserSettings | null) => Partial<UserSettings>,
  ): Promise<void>;
}

/** Lists changed here and still to be sent, as they were before and as they became. */
interface Kept {
  before: Partial<SettingsLists>;
  now: Partial<SettingsLists>;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * An account's settings with its lists (hidden tips, instrument sounds, beta pages, blocked people) kept on this
 * device until they can be laid over the account's. Firestore would keep the write itself, but each is one field:
 * sent later, the whole old list took the place of what another device had changed meanwhile (as kept-edits.ts).
 */
export class SettingsWithEdits implements SettingsRepository {
  readonly #key: string;

  constructor(
    private readonly account: AccountSettings,
    uid: string,
    private readonly store: Pick<
      Storage,
      "getItem" | "setItem" | "removeItem"
    > = localStorage,
    private readonly waitMs = WRITE_WAIT_MS,
  ) {
    this.#key = settingsEditsKey(uid);
  }

  #kept(): Kept | null {
    try {
      const kept = JSON.parse(this.store.getItem(this.#key) ?? "null") as Kept;
      return kept?.before && kept.now ? kept : null;
    } catch {
      return null;
    }
  }

  /** False when the device has no room. */
  #keep(kept: Kept | null): boolean {
    try {
      if (kept) this.store.setItem(this.#key, JSON.stringify(kept));
      else this.store.removeItem(this.#key);
      return true;
    } catch {
      return false;
    }
  }

  async load() {
    const stored = await this.account.load();
    const kept = this.#kept();
    return stored && kept
      ? { ...stored, ...laySettingsLists(stored, kept.before, kept.now) }
      : stored;
  }

  async save(
    settings: UserSettings,
    changed?: readonly (keyof UserSettings)[],
    before: Partial<UserSettings> = {},
  ) {
    const lists = SETTINGS_LISTS.filter(
      (key) => changed?.includes(key) && before[key],
    );
    if (!changed || !lists.length || !this.#add(settings, lists, before))
      return this.account.save(settings, changed);
    const rest = changed.filter((key) => !lists.some((list) => list === key));
    await Promise.all([
      this.flush(),
      rest.length ? this.account.save(settings, rest) : null,
    ]);
  }

  /** On top of what waits already. */
  #add(
    settings: UserSettings,
    lists: readonly (keyof SettingsLists)[],
    before: Partial<UserSettings>,
  ): boolean {
    const kept = this.#kept();
    const only = (from: Partial<UserSettings>) =>
      Object.fromEntries(
        lists.map((key) => [key, from[key]]),
      ) as Partial<SettingsLists>;
    const [was, is] = [only(before), only(settings)];
    return this.#keep({
      before: { ...was, ...kept?.before },
      now: {
        ...kept?.now,
        ...laySettingsLists({ ...settings, ...was, ...kept?.now }, was, is),
      },
    });
  }

  clear() {
    this.#keep(null);
    return this.account.clear();
  }

  /** Whether a change is still kept here. */
  get hasKept(): boolean {
    return this.#kept() !== null;
  }

  /** Send what is waiting. With no connection, or no answer in time, it stays kept. */
  async flush() {
    if (!this.hasKept || globalThis.navigator?.onLine === false) return;
    await sentOrQueued(this.#send(), this.waitMs).catch(() => {});
  }

  async #send() {
    let sent: Kept | null = null;
    await this.account.change((stored) => {
      sent = this.#kept();
      if (!sent) return {};
      // Settings deleted meanwhile: only what was changed here.
      return stored
        ? laySettingsLists(stored, sent.before, sent.now)
        : sent.now;
    });
    const now = this.#kept();
    if (!sent || !now) return;
    const { before, now: given } = sent as Kept;
    // Changed again meanwhile: that began from what the account has just been given.
    this.#keep(
      same(now, sent)
        ? null
        : { before: { ...before, ...now.before, ...given }, now: now.now },
    );
  }
}
