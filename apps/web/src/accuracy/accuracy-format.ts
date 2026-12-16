/** Small pure helpers for the accuracy page: how its numbers and dates are written. */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2026-12-15" as "15 December 2026" (no time zones involved). */
export function longDate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso;
}

/** A figure to its stored precision, or a dash where there was nothing to measure. Never rounded further. */
export function figure(value: number | null | undefined, suffix = "") {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value}${suffix}`
    : "none";
}

/** A figure with its sign shown ("+27.3", "-26"), for errors that run early or late. */
export function signed(value: number | null | undefined, suffix = "") {
  if (typeof value !== "number" || !Number.isFinite(value)) return "none";
  return `${value > 0 ? "+" : value < 0 ? "-" : ""}${Math.abs(value)}${suffix}`;
}

/** The notes of octave N in scientific pitch names: "C4 to B4". */
export const octaveRange = (octave: number) => `C${octave} to B${octave}`;

/** "1 note" / "5 notes". */
export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** A list as words: "a, b and c". */
export function andList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** A sentence that starts with a lower-case letter, started properly. */
export const capital = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

type TunerFigures = {
  rightPct: number | null;
  octaveSlipsPct: number | null;
  medianCents: number | null;
};
type TunerTargets = {
  rightNotePct: number;
  octaveSlipsBelowPct: number;
  medianCents: number;
};

/** Whether a row reaches every tuner target; null where it had no readings to judge. */
export function meetsTargets(row: TunerFigures, targets: TunerTargets) {
  if (
    row.rightPct === null ||
    row.octaveSlipsPct === null ||
    row.medianCents === null
  )
    return null;
  return (
    row.rightPct >= targets.rightNotePct &&
    row.octaveSlipsPct < targets.octaveSlipsBelowPct &&
    row.medianCents <= targets.medianCents
  );
}
