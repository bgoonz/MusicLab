/**
 * Matching what the detector heard to what was played, and the numbers for the tap bench's report.
 */
import { CONDITIONS, LEVELS, type Condition } from "./signals";

/** An onset within this of a tap or click can be it. */
export const WINDOW = 0.03;
/** The plan's proposed target for a tap inside the app: offset within this. */
export const TARGET_MS = 5;

/**
 * Pairs onsets with the true events (taps and metronome clicks), closest pairs first, each used once:
 * the onset a tap gets must not be the click's.
 */
export function match(truth: number[], found: number[]) {
  const pairs: { t: number; f: number; distance: number }[] = [];
  truth.forEach((time, t) =>
    found.forEach((onset, f) => {
      const distance = Math.abs(onset - time);
      if (distance <= WINDOW) pairs.push({ t, f, distance });
    }),
  );
  pairs.sort((a, b) => a.distance - b.distance);
  const taken = new Map<number, number>();
  const used = new Set<number>();
  for (const pair of pairs) {
    if (taken.has(pair.t) || used.has(pair.f)) continue;
    taken.set(pair.t, pair.f);
    used.add(pair.f);
  }
  return {
    /** The onset (index into `found`) for each truth that got one. */
    taken,
    extra: found.length - used.size,
  };
}

export interface Cell {
  attack: string;
  condition: Condition;
  level: number;
  taps: number;
  found: number;
  extra: number;
  /** Detected minus true, seconds, for each tap found. */
  errors: number[];
}

const sorted = (values: number[]) => [...values].sort((a, b) => a - b);

export function median(values: number[]) {
  if (!values.length) return null;
  const s = sorted(values);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function percentile(values: number[], p: number) {
  if (!values.length) return null;
  const s = sorted(values);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]!;
}

export function summarize(cells: Cell[]) {
  const errors = cells.flatMap((c) => c.errors);
  const taps = cells.reduce((n, c) => n + c.taps, 0);
  const found = cells.reduce((n, c) => n + c.found, 0);
  const centre = median(errors);
  const mean = errors.length
    ? errors.reduce((s, v) => s + v, 0) / errors.length
    : null;
  return {
    taps,
    foundPercent: taps ? (100 * found) / taps : null,
    extra: cells.reduce((n, c) => n + c.extra, 0),
    median: centre,
    sd:
      mean === null
        ? null
        : Math.sqrt(
            errors.reduce((s, v) => s + (v - mean) ** 2, 0) / errors.length,
          ),
    /** What is left after calibration has removed the constant part. */
    jitter:
      centre === null
        ? null
        : percentile(
            errors.map((v) => Math.abs(v - centre)),
            95,
          ),
    p95: percentile(errors.map(Math.abs), 95),
    worst: errors.length ? Math.max(...errors.map(Math.abs)) : null,
  };
}

const ms = (value: number | null) =>
  value === null ? "–" : (value * 1000).toFixed(2);

function table(head: string[], rows: string[][], left = 2) {
  return [head, head.map((_, i) => (i < left ? "---" : "---:")), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
}

const HEAD = [
  "Taps",
  "Found %",
  "Extra",
  "Median offset ms",
  "SD ms",
  "95th from median ms",
  "95th ms",
  "Worst ms",
];

function row(cells: Cell[]) {
  const s = summarize(cells);
  const miss = s.p95 !== null && s.p95 * 1000 > TARGET_MS ? " ✗" : "";
  return [
    String(s.taps),
    s.foundPercent === null ? "–" : s.foundPercent.toFixed(1),
    String(s.extra),
    ms(s.median),
    ms(s.sd),
    ms(s.jitter),
    `${ms(s.p95)}${miss}`,
    ms(s.worst),
  ];
}

export function markdown(cells: Cell[], info: { mode: string; when: string }) {
  const attacks = [...new Set(cells.map((c) => c.attack))];
  const byAttack = attacks.flatMap((attack) =>
    CONDITIONS.flatMap((condition) => {
      const list = cells.filter(
        (c) => c.attack === attack && c.condition === condition,
      );
      return list.length ? [[attack, condition, ...row(list)]] : [];
    }),
  );
  const byLevel = LEVELS.flatMap((level) =>
    CONDITIONS.flatMap((condition) => {
      const list = cells.filter(
        (c) => c.level === level && c.condition === condition,
      );
      return list.length ? [[`peak ${level}`, condition, ...row(list)]] : [];
    }),
  );
  const overall = CONDITIONS.flatMap((condition) => {
    const list = cells.filter((c) => c.condition === condition);
    return list.length ? [["all", condition, ...row(list)]] : [];
  });

  return `# Tap bench report (${info.mode}, ${info.when})

The SDK's \`OnsetDetector\`, fed 128-sample blocks as the app's microphone worklet feeds it. Offset is
the time it reported minus the attack's true time (the first sample at a tenth of the attack's peak);
"from median" is what calibration can't remove. ✗ marks a 95th percentile past ${TARGET_MS} ms.

## All attacks

${table(["Attack", "Condition", ...HEAD], overall)}

## By attack

${table(["Attack", "Condition", ...HEAD], byAttack)}

## By level

${table(["Level", "Condition", ...HEAD], byLevel)}
`;
}
