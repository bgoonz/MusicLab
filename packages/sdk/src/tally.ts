/**
 * lab.tally: how often each item (an interval, a chord quality, a string) has been answered right,
 * kept across sessions in the tool's saved data, and a pick that leans toward the weak ones.
 *
 * Ear-training apps keep per-item accuracy and bring weak items back more often; this is that, small
 * enough to live inside `lab.save` (each item keeps only its last `keep` answers, as a string of 1s
 * and 0s).
 */

export interface TallyStats {
  item: string;
  /** Right answers among the kept ones. */
  right: number;
  /** Answers kept (at most `keep`). */
  total: number;
  /** right / total, or null when the item hasn't been asked yet. */
  accuracy: number | null;
}

export interface TallyOptions {
  /** How many recent answers each item keeps (default 20, 5–100). */
  keep?: number;
  /** Random numbers in [0, 1) for `pick` (default Math.random). */
  random?: () => number;
}

export interface Tally {
  /** Record an answer. */
  add(item: string, right: boolean): void;
  /** One item's record. */
  stats(item: string): TallyStats;
  /** The records for these items, in this order (default: every item seen, in first-seen order). */
  entries(items?: readonly string[]): TallyStats[];
  /** Up to `n` items answered at least `min` times (default 3) with the lowest accuracy below 100%, weakest first. */
  weakest(n?: number, items?: readonly string[], min?: number): string[];
  /**
   * Pick one of `items`, more often the ones answered wrong lately (an item never asked counts as half
   * right). `key` turns an item into its tally name (default String). `previous` is avoided when possible.
   */
  pick<T>(items: readonly T[], key?: (item: T) => string, previous?: T): T;
  /** How much more likely `pick` is to choose this item than one always answered right (1 or more). */
  weight(item: string): number;
  /** Forget one item, or everything. */
  reset(item?: string): void;
  /** Plain data for `lab.save`: `{ item: "1101…" }`, oldest answer first. */
  toJSON(): Record<string, string>;
}

const clampKeep = (keep: number | undefined) =>
  Math.min(100, Math.max(5, Math.round(keep ?? 20)));

/** The pick weight for `right` of `total`: 1 + up to 4 for an item always missed, 3 for one never asked. */
export function tallyWeight(right: number, total: number): number {
  // Smoothed with one right and one wrong answer, so a single miss doesn't swamp the pick.
  const accuracy = (right + 1) / (total + 2);
  return 1 + 4 * (1 - accuracy);
}

export function createTally(
  saved?: unknown,
  options: TallyOptions = {},
): Tally {
  const keep = clampKeep(options.keep);
  const random = options.random ?? Math.random;
  const answers = new Map<string, string>();
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const [item, value] of Object.entries(
      saved as Record<string, unknown>,
    )) {
      if (typeof value === "string" && /^[01]*$/.test(value) && value.length)
        answers.set(item, value.slice(-keep));
    }
  }

  const stats = (item: string): TallyStats => {
    const record = answers.get(item) ?? "";
    let right = 0;
    for (const char of record) if (char === "1") right += 1;
    return {
      item,
      right,
      total: record.length,
      accuracy: record.length ? right / record.length : null,
    };
  };

  const tally: Tally = {
    add(item, right) {
      answers.set(
        item,
        `${answers.get(item) ?? ""}${right ? "1" : "0"}`.slice(-keep),
      );
    },
    stats,
    entries(items) {
      return (items ?? [...answers.keys()]).map(stats);
    },
    weakest(n = 3, items, min = 3) {
      return tally
        .entries(items)
        .filter(
          (entry) =>
            entry.total >= min && entry.accuracy !== null && entry.accuracy < 1,
        )
        .sort((a, b) => a.accuracy! - b.accuracy! || b.total - a.total)
        .slice(0, n)
        .map((entry) => entry.item);
    },
    weight(item) {
      const { right, total } = stats(item);
      return tallyWeight(right, total) / tallyWeight(keep, keep);
    },
    pick(items, key = String, previous) {
      if (!items.length)
        throw new RangeError("tally.pick needs a non-empty list");
      const previousKey = previous === undefined ? undefined : key(previous);
      let pool = items.filter((item) => key(item) !== previousKey);
      if (!pool.length) pool = [...items];
      const weights = pool.map((item) => {
        const { right, total } = stats(key(item));
        return tallyWeight(right, total);
      });
      let roll = random() * weights.reduce((sum, weight) => sum + weight, 0);
      for (let i = 0; i < pool.length; i += 1) {
        roll -= weights[i]!;
        if (roll < 0) return pool[i]!;
      }
      return pool[pool.length - 1]!;
    },
    reset(item) {
      if (item === undefined) answers.clear();
      else answers.delete(item);
    },
    toJSON() {
      return Object.fromEntries(answers);
    },
  };
  return tally;
}
