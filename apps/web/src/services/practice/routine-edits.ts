import type { EditableRecords, MapEntries } from "../records";
import { accountWritesSettled } from "../firebase";
import { WRITE_WAIT_MS, sentOrQueued } from "../queued-write";
import { routineEditsKey } from "./routine-edits-key";
import {
  applyRoutineEdit,
  type RoutineEdit,
  type RoutineEdits,
  type RoutineRecord,
} from "./routines";

/**
 * An account's routines, with what was changed on a routine's page kept on this device until it can be laid over
 * the routine as the account has it. Firestore would keep the write itself, but a routine's steps are one field: sent
 * later, the whole old list took the place of what another device had changed meanwhile.
 */

/** An edit still to be sent: what the page had opened, and what it became. */
interface Kept {
  opened: RoutineEdit;
  edited: RoutineEdit;
}

type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const pick = ({ title, drills }: RoutineEdit): RoutineEdit => ({
  title,
  drills,
});
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const codeOf = (error: unknown) =>
  (error as { code?: unknown } | null)?.code ?? "gone";

export class RoutinesWithEdits
  implements EditableRecords<RoutineRecord>, RoutineEdits
{
  constructor(
    private readonly account: EditableRecords<RoutineRecord>,
    private readonly uid: string,
    private readonly store: KeyValueStore = localStorage,
    private readonly waitMs = WRITE_WAIT_MS,
    /** Once what Firestore still holds here has reached the account; false when that can't be known. */
    private readonly settled = () => accountWritesSettled(Infinity),
  ) {}

  /** Routines whose edit goes again once they have reached the account themselves. */
  readonly #waiting = new Set<string>();

  #all(): Record<string, Kept> {
    try {
      return JSON.parse(
        this.store.getItem(routineEditsKey(this.uid)) ?? "{}",
      ) as Record<string, Kept>;
    } catch {
      return {};
    }
  }

  /** Keep this for the routine, or nothing. False when the device has no room. */
  #keep(id: string, kept: Kept | null): boolean {
    const { [id]: before, ...others } = this.#all();
    if (!before && !kept) return true;
    const all = kept ? { ...others, [id]: kept } : others;
    try {
      if (Object.keys(all).length)
        this.store.setItem(routineEditsKey(this.uid), JSON.stringify(all));
      else this.store.removeItem(routineEditsKey(this.uid));
      return true;
    } catch {
      return false;
    }
  }

  #withEdit(record: RoutineRecord): RoutineRecord {
    const kept = this.#all()[record.id];
    return kept
      ? { ...record, ...applyRoutineEdit(record, kept.opened, kept.edited) }
      : record;
  }

  async list() {
    return (await this.account.list()).map((r) => this.#withEdit(r));
  }

  async get(id: string) {
    const record = await this.account.get(id);
    return record && this.#withEdit(record);
  }

  save(record: RoutineRecord) {
    this.#keep(record.id, null);
    return this.account.save(record);
  }

  remove(id: string) {
    this.#keep(id, null);
    return this.account.remove(id);
  }

  patch(
    id: string,
    fields: Parameters<EditableRecords<RoutineRecord>["patch"]>[1],
    entries?: MapEntries,
  ) {
    return this.account.patch(id, fields, entries);
  }

  add(record: RoutineRecord, entries: MapEntries) {
    return this.account.add(record, entries);
  }

  /** The change goes on top of the waiting edit, and takes it along. */
  async update(
    id: string,
    change: (record: RoutineRecord) => RoutineRecord,
    fresh?: RoutineRecord,
  ) {
    let sent: Kept | undefined;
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
        same(now, sent) ? null : { opened: sent.edited, edited: now.edited },
      );
    return saved;
  }

  async edit(id: string, opened: RoutineEdit, edited: RoutineEdit) {
    const before = this.#all()[id];
    const kept = this.#keep(id, {
      opened: before?.opened ?? pick(opened),
      edited: before
        ? applyRoutineEdit(before.edited, opened, edited)
        : pick(edited),
    });
    if (!kept) {
      // No room to keep it: Firestore keeps it, and only what was changed goes.
      await sentOrQueued(
        this.account.patch(id, {
          ...(edited.title !== opened.title ? { title: edited.title } : {}),
          ...(same(edited.drills, opened.drills)
            ? {}
            : { drills: edited.drills }),
        }),
        this.waitMs,
      );
      return pick(edited);
    }
    return pick((await this.#send(id)) ?? edited);
  }

  /** Null: no connection, or no answer in time; the edit stays kept. One that can never go throws. */
  async #send(id: string): Promise<RoutineRecord | null> {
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
   * Whether this device has the routine though the account said it doesn't: one made offline, still on its way there.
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

  /** Send what is waiting. */
  async flush() {
    for (const id of Object.keys(this.#all()))
      await this.#send(id).catch(() => {});
  }
}

/** One per account, for the one listener that sends them when back online. */
const byAccount = new Map<string, RoutinesWithEdits>();

/** The account's storage with its routines' edits kept as above; what waited since the last time goes now. */
export function keepingEdits<
  S extends {
    repositories(uid: string): { routines: EditableRecords<RoutineRecord> };
  },
>(storage: S): S {
  if (typeof window !== "undefined")
    window.addEventListener("online", () => {
      for (const each of byAccount.values()) void each.flush();
    });
  return {
    ...storage,
    repositories(uid: string) {
      const all = storage.repositories(uid);
      let routines: EditableRecords<RoutineRecord> = all.routines;
      try {
        const kept = new RoutinesWithEdits(all.routines, uid);
        byAccount.set(uid, kept);
        void kept.flush();
        routines = kept;
      } catch {
        // Storage blocked: the account's own, as they are.
      }
      return { ...all, routines };
    },
  };
}
