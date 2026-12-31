/**
 * Where a tool's saved progress lives (what tools write with lab.save). The app depends on this
 * interface only. Today it is localStorage. Later it becomes IndexedDB, then Firestore (or
 * Postgres) once accounts exist.
 */
export interface ProgressRepository {
  /**
   * `within`: how long the one asking will wait (ms). An answer from the account later than that never reached the
   * tool, so what it saves then is joined with what the account has.
   */
  load(toolId: string, options?: { within?: number }): Promise<unknown | null>;
  save(toolId: string, data: unknown): Promise<void>;
  clear(toolId: string): Promise<void>;
  /**
   * Everything saved, by tool id. `whole` waits for the account however long it takes, and fails when it can't be
   * read, instead of answering with what this device has (a backup).
   */
  list(options?: {
    whole?: boolean;
  }): Promise<{ toolId: string; data: unknown }[]>;
  clearAll(): Promise<void>;
  /** As `load`, saying whether it is this device's own copy because the account didn't answer (it may be old). */
  loadWithSource?(toolId: string): Promise<{ data: unknown; cached: boolean }>;
  /** From the server only: what it has and when that was saved (ms), or null when it has nothing. */
  loadDated?(toolId: string): Promise<{ data: unknown; at: number } | null>;
  /** What the tool open on this page has saved or loaded, for a copy of it; the tool hasn't seen anything by it. */
  peek?(toolId: string): Promise<unknown | null>;
}

/** What to copy of a tool that may be open: a `load` would count as the tool having seen what another device saved. */
export const peekProgress = (progress: ProgressRepository, toolId: string) =>
  progress.peek ? progress.peek(toolId) : progress.load(toolId);

const PREFIX = "practice-lab:progress:";

/** Said when this device can't keep a save (D-6): the tool and the app show it, never a raw browser error. */
export const STORE_FULL_TEXT =
  "This device couldn't keep your progress: its storage is full or blocked (a private window can block it).";

/** A save this device's storage turned away (full, or blocked in a private window). */
export class ProgressStoreError extends Error {
  readonly code = "store-full";
  constructor(readonly reason?: unknown) {
    super(STORE_FULL_TEXT);
    this.name = "ProgressStoreError";
  }
}

/** Whether a save failed because the device's storage refused it. */
export function isProgressStoreError(error: unknown): boolean {
  return (
    error instanceof ProgressStoreError ||
    (error as { code?: unknown } | null)?.code === "store-full"
  );
}

export class LocalProgressRepository implements ProgressRepository {
  async load(toolId: string) {
    const raw = localStorage.getItem(PREFIX + toolId);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }

  async save(toolId: string, data: unknown) {
    const text = JSON.stringify(data);
    try {
      localStorage.setItem(PREFIX + toolId, text);
    } catch (error) {
      // QuotaExceededError when full; SecurityError when blocked. Said in plain words, once (D-6).
      throw new ProgressStoreError(error);
    }
  }

  async clear(toolId: string) {
    localStorage.removeItem(PREFIX + toolId);
  }

  #keys() {
    return Array.from(
      { length: localStorage.length },
      (_, i) => localStorage.key(i)!,
    ).filter((key) => key.startsWith(PREFIX));
  }

  async list() {
    return this.#keys().flatMap((key) => {
      try {
        const data = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
        return [{ toolId: key.slice(PREFIX.length), data }];
      } catch {
        return []; // Unreadable: nothing to list, as load() answers null for it.
      }
    });
  }

  async clearAll() {
    for (const key of this.#keys()) localStorage.removeItem(key);
  }
}
