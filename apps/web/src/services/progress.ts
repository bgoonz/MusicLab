/**
 * Where a tool's saved progress lives (what tools write with lab.save). The app depends on this
 * interface only. Today it is localStorage. Later it becomes IndexedDB, then Firestore (or
 * Postgres) once accounts exist.
 */
export interface ProgressRepository {
  load(toolId: string): Promise<unknown | null>;
  save(toolId: string, data: unknown): Promise<void>;
  clear(toolId: string): Promise<void>;
  /** Everything saved, by tool id. */
  list(): Promise<{ toolId: string; data: unknown }[]>;
  clearAll(): Promise<void>;
}

const PREFIX = "practice-lab:progress:";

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
    localStorage.setItem(PREFIX + toolId, JSON.stringify(data));
  }

  async clear(toolId: string) {
    localStorage.removeItem(PREFIX + toolId);
  }

  #keys() {
    return Array.from({ length: localStorage.length }, (_, i) =>
      localStorage.key(i)!,
    ).filter((key) => key.startsWith(PREFIX));
  }

  async list() {
    return this.#keys().map((key) => ({
      toolId: key.slice(PREFIX.length),
      data: JSON.parse(localStorage.getItem(key) ?? "null") as unknown,
    }));
  }

  async clearAll() {
    for (const key of this.#keys()) localStorage.removeItem(key);
  }
}
