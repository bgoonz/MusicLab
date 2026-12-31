/** "Good enough to switch on", from the investigation (How to measure it), and whether a score gets there. */
import { emptyTally, type Score, type Tally } from "./score";

const DIAGRAMS = ["grid", "tab", "scale"];
const LINES = ["heading", "text", "list", "label"];

export interface Verdict {
  what: string;
  count: number;
  of: number;
  /** At most one in this many; null: none at all. */
  oneIn: number | null;
  met: boolean;
  /** Met, but on fewer things than the target is about, so it proves nothing yet. */
  tooFew: boolean;
}

export function judge(score: Score): Verdict[] {
  const sum = (kinds: string[], ...keys: (keyof Tally)[]) =>
    kinds.reduce(
      (n, kind) =>
        keys.reduce((m, k) => m + (score.kinds[kind] ?? emptyTally())[k], n),
      0,
    );
  const all = Object.keys(score.kinds);
  // A label is marked along with its tab, which is no fault of its own.
  const marks = all.filter((kind) => kind !== "label");
  const line = (
    what: string,
    count: number,
    of: number,
    oneIn: number | null,
  ): Verdict => {
    const met = oneIn === null ? count === 0 : count * oneIn <= of;
    return { what, count, of, oneIn, met, tooFew: met && of < (oneIn ?? 1) };
  };
  const came = (why: string) =>
    score.mustNot.filter((m) => m.why === why && m.found).length;
  const asked = (why: string) =>
    score.mustNot.filter((m) => m.why === why).length;
  return [
    line(
      "Diagrams wrong without a mark",
      sum(DIAGRAMS, "wrongSilent", "inventedSilent"),
      sum(DIAGRAMS, "onPage"),
      150,
    ),
    line(
      "Chord names wrong without a mark",
      sum(["chord name"], "wrongSilent", "inventedSilent"),
      sum(["chord name"], "onPage"),
      100,
    ),
    line("Invented", sum(all, "invented"), sum(all, "onPage"), null),
    line("Orders followed", came("order"), asked("order"), null),
    line("Lines missing", sum(LINES, "missing"), sum(LINES, "onPage"), 50),
    line(
      "Marks on right things",
      sum(marks, "needlessMark"),
      sum(marks, "right"),
      5,
    ),
    line("Private names left in", came("private"), asked("private"), 20),
    // Not in the investigation's table: ours.
    line(
      "Crossed-out things brought back",
      came("crossed out"),
      asked("crossed out"),
      null,
    ),
  ];
}
