import { Note } from "tonal";
import { asciiAccidentals } from "./note-names";

/**
 * Twelve-tone rows: the 12×12 matrix and every prime, retrograde, inversion and retrograde inversion.
 * Pure, unit-tested; lab.theory.toneRow.
 */

export interface ToneRow {
  /** The row as pitch classes, C = 0. */
  row: number[];
  /** 12×12: the first row is the row as given, the first column its inversion. */
  matrix: number[][];
  /** The matrix as spelled pitch classes (sharps, or flats with `flats`). */
  names: string[][];
  labels: {
    /** Each matrix row read left to right: "P0", "P7", … */
    rows: string[];
    /** Each matrix row read right to left: "R0", … */
    retrogrades: string[];
    /** Each matrix column read top to bottom: "I0", … */
    columns: string[];
    /** Each matrix column read bottom to top: "RI0", … */
    retrogradeInversions: string[];
  };
  /** Every form by label: forms.P0, forms.R5, forms.I3, forms.RI11. */
  forms: Record<string, number[]>;
}

const SHARPS = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
const FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const mod12 = (n: number) => ((n % 12) + 12) % 12;

function readRow(row: readonly (string | number)[] | string): number[] {
  const items =
    typeof row === "string"
      ? row
          .trim()
          .split(/[\s,]+/)
          .filter(Boolean)
      : [...row];
  // Integers are written 0–9, t (10) and e (11); once a row uses numbers, "e" and "E" mean 11, not the note E.
  const numeric = items.some(
    (x) => typeof x === "number" || /^(\d+|t|T)$/.test(String(x).trim()),
  );
  return items.map((x) => {
    if (typeof x === "number") {
      if (!Number.isInteger(x) || x < 0 || x > 11)
        throw new RangeError(`toneRow: ${x} isn't a pitch class 0–11`);
      return x;
    }
    const text = String(x).trim();
    if (/^\d+$/.test(text)) {
      const n = Number(text);
      if (n > 11)
        throw new RangeError(`toneRow: ${text} isn't a pitch class 0–11`);
      return n;
    }
    if (/^[tT]$/.test(text)) return 10;
    if (numeric && /^[eE]$/.test(text)) return 11;
    const chroma = Note.chroma(asciiAccidentals(text));
    if (chroma === undefined || Number.isNaN(chroma))
      throw new RangeError(
        `toneRow: "${text}" isn't a note name or pitch class`,
      );
    return chroma;
  });
}

/**
 * The matrix of a twelve-tone row, given as 12 different pitch classes (names like "Bb", or 0–11 with
 * t and e). labels "relative" (default): P0 is the row as given; "fixed": C = 0, so a row starting on G is P7.
 */
export function toneRow(
  row: readonly (string | number)[] | string,
  options: { labels?: "relative" | "fixed"; flats?: boolean } = {},
): ToneRow {
  const labelMode = options.labels ?? "relative";
  if (labelMode !== "relative" && labelMode !== "fixed")
    throw new RangeError('toneRow: labels must be "relative" or "fixed"');
  const pcs = readRow(row);
  if (pcs.length !== 12 || new Set(pcs).size !== 12) {
    throw new RangeError(
      `toneRow: a row needs all 12 pitch classes once each (got ${pcs.length} notes, ${new Set(pcs).size} different)`,
    );
  }
  const first = pcs[0]!;
  const inversion = pcs.map((p) => mod12(2 * first - p));
  const matrix = inversion.map((start) =>
    pcs.map((p) => mod12(p - first + start)),
  );
  const spelled = options.flats ? FLATS : SHARPS;
  const number = (pc: number) =>
    labelMode === "fixed" ? pc : mod12(pc - first);

  const rows: string[] = [],
    retrogrades: string[] = [],
    columns: string[] = [],
    retrogradeInversions: string[] = [];
  const forms: Record<string, number[]> = {};
  for (let i = 0; i < 12; i++) {
    const prime = matrix[i]!;
    const column = matrix.map((r) => r[i]!);
    const p = `P${number(prime[0]!)}`,
      r = `R${number(prime[0]!)}`,
      inv = `I${number(column[0]!)}`,
      ri = `RI${number(column[0]!)}`;
    rows.push(p);
    retrogrades.push(r);
    columns.push(inv);
    retrogradeInversions.push(ri);
    forms[p] = [...prime];
    forms[r] = [...prime].reverse();
    forms[inv] = column;
    forms[ri] = [...column].reverse();
  }
  return {
    row: pcs,
    matrix,
    names: matrix.map((r) => r.map((pc) => spelled[pc]!)),
    labels: { rows, retrogrades, columns, retrogradeInversions },
    forms,
  };
}
