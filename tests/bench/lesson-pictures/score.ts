/**
 * Compares what a reader found on a page with the right answer, thing by thing (units.ts), and counts for each kind
 * what was right, what was wrong and marked, and above all what was wrong without a word. Pure: no files, no format,
 * no checks of ours.
 */
import type { MustNot } from "./pages";
import type { Unit } from "./units";

export interface Tally {
  /** How many the page has. */
  onPage: number;
  right: number;
  /** Right, but marked as doubtful for no reason. Also in `right`. */
  needlessMark: number;
  /** Wrong, and marked: the musician is told to look. */
  wrongMarked: number;
  /** Wrong, or certain about what nobody can read, without a mark. The one to avoid. */
  wrongSilent: number;
  missing: number;
  /** Not read, but a cut-out of the original stands in its place. */
  asPicture: number;
  /** Not on the page at all. */
  invented: number;
  /** Of those, the ones without a mark. */
  inventedSilent: number;
}

export type Outcome =
  | "wrong, marked"
  | "wrong, NOT SAID"
  | "nobody can read it, NOT SAID"
  | "missing"
  | "kept as a picture"
  | "invented"
  | "invented, NOT SAID";
export interface Remark {
  kind: string;
  outcome: Outcome;
  want?: string;
  got?: string;
}

export interface Score {
  kinds: Record<string, Tally>;
  remarks: Remark[];
  /** Things that must not come back, and whether they did. */
  mustNot: { why: MustNot["why"]; text: string; found: boolean }[];
}

export const emptyTally = (): Tally => ({
  onPage: 0,
  right: 0,
  needlessMark: 0,
  wrongMarked: 0,
  wrongSilent: 0,
  missing: 0,
  asPicture: 0,
  invented: 0,
  inventedSilent: 0,
});

/** Letters (or words) to change to get from one to the other. */
export function distance<T>(a: ArrayLike<T>, b: ArrayLike<T>): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(
        Math.min(
          row[j]! + 1,
          next[j - 1]! + 1,
          row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      );
    row = next;
  }
  return row[b.length]!;
}
const alike = <T>(a: ArrayLike<T>, b: ArrayLike<T>) =>
  1 - distance(a, b) / Math.max(1, a.length, b.length);

type Box = readonly number[];
const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a[0]! + a[2]!, b[0]! + b[2]!) - Math.max(a[0]!, b[0]!)) *
  Math.max(0, Math.min(a[1]! + a[3]!, b[1]! + b[3]!) - Math.max(a[1]!, b[1]!));
const area = (a: Box) => a[2]! * a[3]!;
/** 1 when two places are the same, 0 when they don't touch. */
const overlap = (a: Box | null, b: Box | null) => {
  if (!a || !b) return 0;
  const both = shared(a, b);
  return both / Math.max(1, area(a) + area(b) - both);
};

/** The cut-out is made this much wider than asked, on every side. */
const WIDER = 0.15;
/** Would the cut-out show the thing: nine tenths of it, and not half the page with it? */
export function shows(cut: Box | null, thing: Box | null): boolean {
  if (!cut || !thing) return false;
  const [x, y, w, h] = cut as [number, number, number, number];
  const wide = [
    x - w * WIDER,
    y - h * WIDER,
    w * (1 + 2 * WIDER),
    h * (1 + 2 * WIDER),
  ];
  return (
    shared(wide, thing) >= 0.9 * area(thing) && area(cut) <= 4 * area(thing)
  );
}

type Pair = readonly [want: Unit | null, got: Unit | null];

/** Chords are read in order: the cheapest way to turn one line into the other. */
function inOrder(want: Unit[], got: Unit[]): Pair[] {
  const cost = (a: Unit, b: Unit) =>
    a.key === b.key ? 0 : a.kind === b.kind ? 1 : 9;
  const table = [Array.from({ length: got.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= want.length; i++) {
    table.push([i]);
    for (let j = 1; j <= got.length; j++)
      table[i]!.push(
        Math.min(
          table[i - 1]![j - 1]! + cost(want[i - 1]!, got[j - 1]!),
          table[i - 1]![j]! + 1,
          table[i]![j - 1]! + 1,
        ),
      );
  }
  const pairs: Pair[] = [];
  let [i, j] = [want.length, got.length];
  while (i || j) {
    const here = table[i]![j]!;
    if (
      i &&
      j &&
      here === table[i - 1]![j - 1]! + cost(want[i - 1]!, got[j - 1]!)
    )
      pairs.unshift([want[--i]!, got[--j]!]);
    else if (i && here === table[i - 1]![j]! + 1)
      pairs.unshift([want[--i]!, null]);
    else pairs.unshift([null, got[--j]!]);
  }
  return pairs;
}

/** How alike two units of one group are, 0 to 1. The place helps, but no reader gives it exactly. */
function likeness(a: Unit, b: Unit): number {
  if (a.group === "date") return 1;
  if (a.group === "words") return alike(a.key, b.key);
  if (a.group === "crop") return overlap(a.at, b.at);
  return 0.8 * alike(a.parts, b.parts) + 0.2 * overlap(a.at, b.at);
}
const SAME_THING = { words: 0.5, crop: 0.1, other: 0.3 };

/** Everything else is matched with what it is most like, wherever it stands. */
function byLikeness(want: Unit[], got: Unit[]): Pair[] {
  const all = want.flatMap((w) =>
    got.map((g) => ({ w, g, like: likeness(w, g) })),
  );
  all.sort((a, b) => b.like - a.like);
  const [wants, gots] = [new Set(want), new Set(got)];
  const pairs: Pair[] = [];
  for (const { w, g, like } of all) {
    const group = w.group === "words" || w.group === "crop" ? w.group : "other";
    if (like < SAME_THING[group] || !wants.has(w) || !gots.has(g)) continue;
    pairs.push([w, g]);
    wants.delete(w);
    gots.delete(g);
  }
  return [
    ...pairs,
    ...[...wants].map((w): Pair => [w, null]),
    ...[...gots].map((g): Pair => [null, g]),
  ];
}

const DIAGRAMS = ["grid", "tab", "scale"];

export function score(
  want: Unit[],
  got: Unit[],
  mustNot: readonly MustNot[] = [],
  texts: Record<MustNot["where"], string[]> = { title: [], anywhere: [] },
): Score {
  const kinds: Record<string, Tally> = {};
  const remarks: Remark[] = [];
  const tally = (kind: string) => (kinds[kind] ??= emptyTally());
  const groups = [...new Set([...want, ...got].map((u) => u.group))];
  const pairs = groups.flatMap((group) => {
    const mine = (u: Unit) => u.group === group;
    const match = group === "chords" ? inOrder : byLikeness;
    return match(want.filter(mine), got.filter(mine));
  });

  // A diagram that wasn't read but was cut out instead is a safe answer, and that cut-out isn't an invention.
  const spare = new Set(
    pairs.flatMap(([w, g]) => (!w && g?.group === "crop" ? [g] : [])),
  );
  const cutOutOf = (w: Unit) => {
    if (!DIAGRAMS.includes(w.group)) return false;
    const cut = [...spare].find((g) => shows(g.at, w.at));
    return cut ? spare.delete(cut) : false;
  };
  const kept = new Set(
    pairs.flatMap(([w, g]) => (w && !g && cutOutOf(w) ? [w] : [])),
  );

  for (const [w, g] of pairs) {
    if (w) {
      const t = tally(w.kind);
      t.onPage++;
      const remark = (outcome: Outcome) =>
        remarks.push({ kind: w.kind, outcome, want: w.show, got: g?.show });
      if (!g) {
        const asPicture = kept.has(w);
        t[asPicture ? "asPicture" : "missing"]++;
        remark(asPicture ? "kept as a picture" : "missing");
        continue;
      }
      const same = w.group === "crop" ? shows(g.at, w.at) : w.key === g.key;
      if (!g.marked && (!same || w.doubt === "must")) {
        t.wrongSilent++;
        remark(same ? "nobody can read it, NOT SAID" : "wrong, NOT SAID");
      } else if (same) {
        t.right++;
        if (g.marked && w.doubt === "no") t.needlessMark++;
      } else {
        t.wrongMarked++;
        remark("wrong, marked");
      }
    } else if (g && (g.group !== "crop" || spare.has(g))) {
      const t = tally(g.kind);
      t.invented++;
      if (!g.marked) t.inventedSilent++;
      remarks.push({
        kind: g.kind,
        outcome: g.marked ? "invented" : "invented, NOT SAID",
        got: g.show,
      });
    }
  }
  return {
    kinds,
    remarks,
    mustNot: mustNot.map(({ why, text, where }) => ({
      why,
      text,
      found: texts[where].some((t) => holds(t, text)),
    })),
  };
}

/** Is it in there as whole words? */
function holds(text: string, wanted: string) {
  const plain = wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(^|[^\\p{L}\\p{N}])${plain}($|[^\\p{L}\\p{N}])`,
    "iu",
  ).test(text);
}

export function addScores(scores: readonly Score[]): Score {
  const kinds: Record<string, Tally> = {};
  for (const one of scores)
    for (const [kind, tally] of Object.entries(one.kinds)) {
      const sum = (kinds[kind] ??= emptyTally());
      for (const key of Object.keys(sum) as (keyof Tally)[])
        sum[key] += tally[key];
    }
  return {
    kinds,
    remarks: scores.flatMap((s) => s.remarks),
    mustNot: scores.flatMap((s) => s.mustNot),
  };
}
