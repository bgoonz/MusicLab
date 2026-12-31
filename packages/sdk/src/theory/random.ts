/**
 * Small randomness helpers for exercises. `lab.random` uses Math.random; `lab.random.seeded(seed)`
 * gives the same helpers driven by a seed, so an exercise can be repeated exactly (benchmarks,
 * assignments, a drill a teacher shares).
 */

/** A seed as text ("week-3") or a number, turned into 32 bits (FNV-1a for text). */
export function seedNumber(seed: string | number): number {
  if (typeof seed === "number" && Number.isFinite(seed))
    return Math.trunc(seed) >>> 0;
  let hash = 0x811c9dc5;
  for (const char of String(seed)) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** mulberry32: a small, fast generator of numbers in [0, 1) from a 32-bit state. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandom(next: () => number = Math.random) {
  const random = {
    /** A number in [0, 1). */
    next(): number {
      return next();
    },

    /** Integer from min to max, inclusive. */
    int(min: number, max: number): number {
      const low = Math.ceil(Math.min(min, max));
      const high = Math.floor(Math.max(min, max));
      return low + Math.floor(next() * (high - low + 1));
    },

    float(min: number, max: number): number {
      return min + next() * (max - min);
    },

    /** True with probability p (0–1). */
    chance(p: number): boolean {
      return next() < p;
    },

    pick<T>(items: readonly T[]): T {
      if (items.length === 0)
        throw new RangeError("random.pick needs a non-empty list");
      return items[Math.floor(next() * items.length)] as T;
    },

    /** Pick an item that differs from `previous` when possible, so quizzes don't repeat. */
    pickNew<T>(items: readonly T[], previous: T | undefined): T {
      // Every item equal to `previous` (["a", "a"]) would loop forever.
      if (items.length < 2 || items.every((item) => item === previous))
        return random.pick(items);
      let item = random.pick(items);
      while (item === previous) item = random.pick(items);
      return item;
    },

    /**
     * An item other than `previous`, or undefined when there is none: something due for review, say, that
     * isn't what was only just answered. `same` tells which items count as the same one.
     */
    pickOther<T, P = T>(
      items: readonly T[],
      previous: P | null | undefined,
      same: (item: T, previous: P) => boolean = Object.is,
    ): T | undefined {
      const others =
        previous === null || previous === undefined
          ? items
          : items.filter((item) => !same(item, previous));
      return others.length ? random.pick(others) : undefined;
    },

    /** A shuffled copy. */
    shuffle<T>(items: readonly T[]): T[] {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
      }
      return copy;
    },

    /** n distinct items. */
    sample<T>(items: readonly T[], n: number): T[] {
      return random.shuffle(items).slice(0, Math.max(0, n));
    },

    /**
     * The same helpers driven by a seed: seeded("week-3") always gives the same sequence. Make a
     * new one for each exercise you want to repeat, e.g. seeded(`${level}-${passageNumber}`).
     */
    seeded(seed: string | number) {
      return createRandom(mulberry32(seedNumber(seed)));
    },
  };
  return random;
}

export const random = createRandom();
export type Random = ReturnType<typeof createRandom>;
