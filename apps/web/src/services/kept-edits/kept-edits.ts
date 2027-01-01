import { accountWritesSettled } from "../firebase";
import { WRITE_WAIT_MS, sentOrQueued } from "../firestore/queued-write";
import type { EditableRecords, MapEntries, OwnedRecord } from "../records";

/**
 * An account's records of one kind, with what was changed on their page kept on this device until it can be laid over
 * the record as the account has it. Firestore would keep the write itself, but a routine's steps or a lesson's plan are
 * one field: sent later, the whole old list took the place of what another device had changed meanwhile.
 */

/** An edit still to be sent: the fields it changed, as the page had opened them and as they became. */
interface Kept<T> {
  opened: Partial<T>;
  edited: Partial<T>;
}

type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** What the constructor takes after the account and the key. */
export type KeepingOptions = [
  store?: KeyValueStore,
  waitMs?: number,
  settled?: () => Promise<boolean>,
];

function pick<T>(record: Partial<T>, fields: readonly (keyof T)[]) {
  return Object.fromEntries(
    fields.map((field) => [field, record[field]]),
  ) as Partial<T>;
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const codeOf = (error: unknown) =>
  (error as { code?: unknown } | null)?.code ?? "gone";

export abstract class RecordsWithEdits<
  T extends OwnedRecord,
> implements EditableRecords<T> {
  constructor(
    private readonly account: EditableRecords<T>,
    private readonly key: string,
    private readonly store: KeyValueStore = localStorage,
    private readonly waitMs = WRITE_WAIT_MS,
    /** Once what Firestore still holds here has reached the account; false when that can't be known. */
    private readonly settled = () => accountWritesSettled(Infinity),
  ) {}

  /** An edit laid over the record as it is now. `opened` and `edited` have only the fields it changed. */
  protected abstract lay(current: T, opened: Partial<T>, edited: Partial<T>): T;

  /** Records whose edit goes again once they have reached the account themselves. */
  readonly #waiting = new Set<string>();

  #all(): Record<string, Kept<T>> {
    try {
      return JSON.parse(this.store.getItem(this.key) ?? "{}") as Record<
        string,
        Kept<T>
      >;
    } catch {
      return {};
    }
  }

  /** Keep this for the record, or nothing. False when the device has no room. */
  #keep(id: string, kept: Kept<T> | null): boolean {
    const { [id]: before, ...others } = this.#all();
    if (!before && !kept) return true;
    const all = kept ? { ...others, [id]: kept } : others;
    try {
      if (Object.keys(all).length)
        this.store.setItem(this.key, JSON.stringify(all));
      else this.store.removeItem(this.key);
      return true;
    } catch {
      return false;
    }
  }

  #withEdit(record: T): T {
    const kept = this.#all()[record.id];
    return kept ? this.lay(record, kept.opened, kept.edited) : record;
  }

  async list() {
    return (await this.account.list()).map((r) => this.#withEdit(r));
  }

  async get(id: string) {
    const record = await this.account.get(id);
    return record && this.#withEdit(record);
  }

  save(record: T) {
    this.#keep(record.id, null);
    return this.account.save(record);
  }

  remove(id: string) {
    this.#keep(id, null);
    return this.account.remove(id);
  }

  patch(
    id: string,
    fields: Parameters<EditableRecords<T>["patch"]>[1],
    entries?: MapEntries,
  ) {
    return this.account.patch(id, fields, entries);
  }

  add(record: T, entries: MapEntries) {
    return this.account.add(record, entries);
  }

  /** The change goes on top of the waiting edit, and takes it along. */
  async update(id: string, change: (record: T) => T, fresh?: T) {
    let sent: Kept<T> | undefined;
    const saved = await this.account.update(
      id,
      (record) => {
        sent = this.#all()[id];
        return change(this.#withEdit(record));
      },
      fresh,
    );
    const now = this.#all()[id];
    if (sent && now)
      // Edited again meanwhile: that edit began from what the account has just been given.
      this.#keep(
        id,
        same(now, sent)
          ? null
          : { opened: { ...now.opened, ...sent.edited }, edited: now.edited },
      );
    return saved;
  }

  /** Keep a change of these fields and send it. The record as the account has it now, or null: it waits here. */
  protected async keepAndSend(
    id: string,
    opened: Partial<T>,
    edited: Partial<T>,
    fields: readonly (keyof T)[],
  ): Promise<T | null> {
    const before = this.#all()[id];
    const [from, to] = [pick(opened, fields), pick(edited, fields)];
    const kept = this.#keep(id, {
      opened: { ...from, ...before?.opened },
      edited: before
        ? pick(this.lay({ ...opened, ...before.edited } as T, from, to), [
            ...new Set([
              ...(Object.keys(before.edited) as (keyof T)[]),
              ...fields,
            ]),
          ])
        : to,
    });
    if (kept) return this.#send(id);
    // No room to keep it: Firestore keeps it, and only what was changed goes.
    const changed = fields.filter((field) => !same(to[field], from[field]));
    await sentOrQueued(this.account.patch(id, pick(to, changed)), this.waitMs);
    return null;
  }

  /** Null: no connection, or no answer in time; the edit stays kept. One that can never go throws. */
  async #send(id: string): Promise<T | null> {
    if (globalThis.navigator?.onLine === false) return null;
    const step = this.update(id, (record) => record).catch((error: unknown) =>
      this.#refused(id, error),
    );
    return (await sentOrQueued(step, this.waitMs)) ? step : null;
  }

  /** Null: the edit stays kept, for later. Throws what is final. */
  async #refused(id: string, error: unknown): Promise<null> {
    const code = codeOf(error);
    const gone = code === "gone" || code === "not-found";
    if (gone && (await this.#stillHere(id))) {
      this.#sendOnceThere(id);
      return null;
    }
    const never = gone || code === "invalid-argument";
    if (never) this.#keep(id, null);
    if (never || code === "permission-denied") throw error;
    return null;
  }

  /**
   * Whether this device has the record though the account said it doesn't: one made offline, still on its way there.
   * One deleted on another device is gone here too, as soon as the account answers.
   */
  #stillHere(id: string): Promise<boolean> {
    return this.account.get(id).then(Boolean, () => true);
  }

  #sendOnceThere(id: string) {
    if (this.#waiting.has(id)) return;
    this.#waiting.add(id);
    void this.settled()
      .then((there) => (there ? this.#send(id) : null))
      .catch(() => {})
      .finally(() => this.#waiting.delete(id));
  }

  /** Whether an edit is still kept here. */
  get hasKept(): boolean {
    return Object.keys(this.#all()).length > 0;
  }

  /** Send what is waiting. */
  async flush() {
    for (const id of Object.keys(this.#all()))
      await this.#send(id).catch(() => {});
  }
}
