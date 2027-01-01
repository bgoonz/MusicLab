import { inOneStep } from "../firestore/queued-write";
import type { EditableRecords, OwnedRecord } from "../records";

/**
 * Change an account's record whose edits can wait on this device (kept-edits.ts): in one step on the account when it
 * answers. Offline, without an answer in time, or for a record made offline that is itself still on its way there,
 * `keep` holds the change until it can be laid over the record. `known` is the copy the page read.
 */
export async function changeRecord<T extends OwnedRecord>(
  records: Pick<EditableRecords<T>, "get" | "update">,
  known: T,
  change: (record: T) => T,
  keep: (known: T, next: T) => Promise<T>,
): Promise<T> {
  // What the step made of the record, should no answer come to it: it can have arrived all the same.
  let made: { from: T; to: T } | undefined;
  // The change itself said no ("This video is already here."): that is the answer.
  let refused = false;
  if (globalThis.navigator?.onLine !== false)
    try {
      return await inOneStep<T>(
        (apply) => records.update(known.id, apply),
        (record) => {
          refused = true;
          const to = change(record);
          refused = false;
          made = { from: record, to };
          return to;
        },
      );
    } catch (error) {
      // Firestore runs a step again when the answer to it was lost. "Already here" is then our own change, which did
      // arrive: laid over the record once more it adds nothing.
      if (refused && made) return keep(made.from, made.to);
      const code = (error as { code?: unknown } | null)?.code;
      // One made offline can still be on its way to the account, which then doesn't know it.
      const onItsWay =
        !refused &&
        code === undefined &&
        (await records.get(known.id).catch(() => null));
      if (code !== "unavailable" && !onItsWay) throw error;
    }
  return made ? keep(made.from, made.to) : keep(known, change(known));
}
