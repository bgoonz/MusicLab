import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type OpenDBCallbacks,
} from "idb";

/**
 * One connection to a database on this device, opened when it is first needed and kept. A connection the browser
 * closed by itself (Safari does while the app is in the background) or one that never opened is let go, so the next
 * read or write opens a new one instead of failing until the page is reloaded.
 */
export function keptDatabase<S extends DBSchema | unknown = unknown>(
  name: string,
  version: number,
  callbacks: OpenDBCallbacks<S>,
): () => Promise<IDBPDatabase<S>> {
  let kept: Promise<IDBPDatabase<S>> | null = null;
  return () => {
    if (kept) return kept;
    const forget = () => {
      if (kept === opening) kept = null;
    };
    const opening = openDB<S>(name, version, {
      ...callbacks,
      terminated: forget,
    });
    kept = opening;
    opening.catch(forget);
    return opening;
  };
}
