import { printOf } from "../tools/offline-progress";

/**
 * An import of a backup that stopped halfway (the connection went, the page was closed): which tools and setups it
 * had begun, and under which ids, kept in this browser until it ends. The same file chosen again goes on from there
 * instead of making a second copy of each. Without storage it is as if nothing had been begun.
 */
export interface UnfinishedImport {
  /** Id in the file to id here. */
  ids: ReadonlyMap<string, string>;
  /** Noted before anything is written under `to`. */
  begin: (from: string, to: string) => void;
  end: () => void;
}

const key = (userId: string) => `practice-lab:unfinished-import:${userId}`;

export function unfinishedImport(
  userId: string,
  text: string,
): UnfinishedImport {
  const file = printOf(text);
  let ids = new Map<string, string>();
  try {
    const kept = JSON.parse(localStorage.getItem(key(userId)) ?? "null") as {
      file?: unknown;
      ids?: [string, string][];
    } | null;
    if (kept?.file === file && Array.isArray(kept.ids)) ids = new Map(kept.ids);
  } catch {
    // Nothing kept, or not readable.
  }
  return {
    ids,
    begin(from, to) {
      if (ids.get(from) === to) return;
      ids.set(from, to);
      try {
        localStorage.setItem(
          key(userId),
          JSON.stringify({ file, ids: [...ids] }),
        );
      } catch {
        // A second try makes copies then, as before.
      }
    },
    end() {
      try {
        localStorage.removeItem(key(userId));
      } catch {
        // Kept: the same file again would look for what is there first.
      }
    },
  };
}
