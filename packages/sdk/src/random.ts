/** Small randomness helpers for exercises. */
export const random = {
  /** Integer from min to max, inclusive. */
  int(min: number, max: number): number {
    const low = Math.ceil(Math.min(min, max));
    const high = Math.floor(Math.max(min, max));
    return low + Math.floor(Math.random() * (high - low + 1));
  },

  float(min: number, max: number): number {
    return min + Math.random() * (max - min);
  },

  /** True with probability p (0–1). */
  chance(p: number): boolean {
    return Math.random() < p;
  },

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError("random.pick needs a non-empty list");
    return items[Math.floor(Math.random() * items.length)] as T;
  },

  /** Pick an item that differs from `previous` when possible, so quizzes don't repeat. */
  pickNew<T>(items: readonly T[], previous: T | undefined): T {
    if (items.length < 2) return random.pick(items);
    let item = random.pick(items);
    while (item === previous) item = random.pick(items);
    return item;
  },

  /** A shuffled copy. */
  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
  },

  /** n distinct items. */
  sample<T>(items: readonly T[], n: number): T[] {
    return random.shuffle(items).slice(0, Math.max(0, n));
  },
};

export type Random = typeof random;
