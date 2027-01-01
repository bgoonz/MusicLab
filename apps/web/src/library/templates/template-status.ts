import type { Firestore } from "firebase/firestore";
import type { PublicDocs } from "../../services/firestore/public-docs";
import {
  EMPTY_TEMPLATE_STATUS,
  TEMPLATE_STATUS_COLLECTION,
  TEMPLATE_STATUS_DOC,
  parseTemplateStatus,
  templateIsExample,
  templateListed,
  templateState,
  withTemplateState,
  type StoredTemplateState,
  type TemplateState,
  type TemplateStatus,
} from "../../../../../templates/catalog-status";

export {
  templateIsExample,
  templateListed,
  templateState,
  type StoredTemplateState,
  type TemplateState,
  type TemplateStatus,
};

/**
 * The live hidden/deleted template lists (templates/catalog-status.ts), kept in one place for the
 * whole app: it starts from the copy this browser saw last, so a reload doesn't flash a hidden
 * template back, then follows Firestore.
 */
const CACHE_KEY = "practice-lab:template-status";

function readCache(): TemplateStatus {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? parseTemplateStatus(JSON.parse(raw)) : EMPTY_TEMPLATE_STATUS;
  } catch {
    return EMPTY_TEMPLATE_STATUS;
  }
}

let current: TemplateStatus | null = null;
const listeners = new Set<() => void>();

/** Calls `listener` whenever the status changes; returns a function that stops it. */
export const subscribeTemplateStatus = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
let started: Promise<void> | null = null;

/** Whether followTemplateStatus has been called in this page view. */
export const templateStatusStarted = () => started !== null;

/** The status now (the cached copy until Firestore answers). */
export function currentTemplateStatus(): TemplateStatus {
  return (current ??= readCache());
}

function publish(next: TemplateStatus) {
  current = next;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // storage blocked: the lists just wait for the database on each load
  }
  for (const listener of listeners) listener();
}

/** Starts following the status document (once per page view). */
export function followTemplateStatus(
  loadDb: () => Promise<Firestore>,
  publicDocs: PublicDocs | null = null,
) {
  if (started) return started;
  if (publicDocs) {
    publicDocs.watch(
      `${TEMPLATE_STATUS_COLLECTION}/${TEMPLATE_STATUS_DOC}`,
      (data) => publish(parseTemplateStatus(data)),
    );
    return (started = Promise.resolve());
  }
  started ??= Promise.all([loadDb(), import("firebase/firestore")])
    .then(([db, { doc, onSnapshot }]) => {
      onSnapshot(
        doc(db, TEMPLATE_STATUS_COLLECTION, TEMPLATE_STATUS_DOC),
        (snapshot) => publish(parseTemplateStatus(snapshot.data())),
        // Unreadable (offline, blocked): keep what we had.
        () => {},
      );
    })
    .catch(() => {
      started = null;
    });
  return started;
}

/**
 * Moves one template to `state` (listed restores it). A transaction, so two admins changing different
 * templates at once don't undo each other.
 */
export async function setTemplateState(
  db: Firestore,
  file: string,
  state: StoredTemplateState,
): Promise<TemplateStatus> {
  const { doc, runTransaction } = await import("firebase/firestore");
  const ref = doc(db, TEMPLATE_STATUS_COLLECTION, TEMPLATE_STATUS_DOC);
  const saved = await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const next = withTemplateState(
      parseTemplateStatus(snapshot.data()),
      file,
      state,
    );
    transaction.set(ref, { ...next, updatedAt: Date.now() });
    return next;
  });
  // Shown here at once, also where this page reads the list only now and then.
  publish(saved);
  return saved;
}
