/** Small randomness helpers for exercises, optionally seeded so an exercise can be repeated. */

/** A string or number seed to a 32-bit state (cyrb53-style mixing, low bits). */
function hashSeed(seed: string | number): number {
  const text = String(seed);
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

/** mulberry32: a tiny, fast generator with good enough spread for exercises (not for secrets). */
function mulberry32(state: number): () => number {
  let a = state >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function createRandom(next: () => number) {
  const api = {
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
      if (items.length === 0) throw new RangeError("random.pick needs a non-empty list");
      return items[Math.floor(next() * items.length)] as T;
    },

    /** Pick an item that differs from `previous` when possible, so quizzes don't repeat. */
    pickNew<T>(items: readonly T[], previous: T | undefined): T {
      if (items.length < 2) return api.pick(items);
      let item = api.pick(items);
      while (item === previous) item = api.pick(items);
      return item;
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
      return api.shuffle(items).slice(0, Math.max(0, n));
    },
  };
  return api;
}

export type SeededRandom = ReturnType<typeof createRandom>;

export const random = {
  ...createRandom(Math.random),

  /**
   * A generator with the same methods that always gives the same sequence for the same seed, so
   * an exercise can be repeated exactly: a benchmark, an assignment, a drill shared by link.
   * `lab.random.seeded("week-49").pick(notes)` gives the same note every time.
   */
  seeded(seed: string | number): SeededRandom {
    if (typeof seed !== "string" && !Number.isFinite(seed)) throw new TypeError("random.seeded needs a string or a finite number");
    return createRandom(mulberry32(hashSeed(seed)));
  },

  /** A short, readable seed (e.g. "k7q2mx") to show the player or save with a result. */
  makeSeed(length = 6): string {
    let seed = "";
    for (let i = 0; i < Math.max(1, Math.min(32, Math.floor(length))); i++) seed += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
    return seed;
  },
};

export type Random = typeof random;
