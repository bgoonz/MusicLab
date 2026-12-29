import {
  writeBatch,
  type DocumentReference,
  type Firestore,
  type WriteBatch,
} from "firebase/firestore";

/** Write to many documents, a batch at a time and in order (a batch holds 500 writes). */
export async function inBatches(
  db: Firestore,
  refs: DocumentReference[],
  write: (batch: WriteBatch, ref: DocumentReference) => void,
) {
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + 450)) write(batch, ref);
    await batch.commit();
  }
}

/**
 * Delete `refs`, then `last`; `last` goes in the final batch, after the others, for documents whose rules
 * read the one they belong to (a post's comments and likes, a live lesson's transcript).
 */
export const deleteInBatches = (
  db: Firestore,
  refs: DocumentReference[],
  last?: DocumentReference,
) =>
  inBatches(db, last ? [...refs, last] : refs, (batch, ref) =>
    batch.delete(ref),
  );
