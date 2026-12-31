/** Scores for the tuner bench, and the tables in docs/features/tools/listening-bench.md. */
import type { Condition } from "./conditions";
import type { Heard } from "./listen";
import { STEADY_CENTS } from "./reference";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (midi: number) =>
  `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
const cents = (hz: number, ref: number) => 1200 * Math.log2(hz / ref);

/** The plan's proposed targets (docs/plans/product/professional-tool.md, The bar). */
export const TARGET = { right: 99, octave: 0.5, median: 2 };

/** One note under one condition. */
export interface Case {
  source: "synthetic" | "recorded";
  /** The instrument, or the synthetic timbre. */
  instrument: string;
  /** "piano/60.mp3", or "A0 sine" for a made-up note. */
  label: string;
  condition: Condition;
  /** The pitch measured (or made), its nearest note, and that note's distance from the file's name. */
  trueHz: number;
  trueMidi: number;
  centsFromNamed: number;
  wobble: number;
  /** The note's steady part, seconds into the file. */
  steadyStart: number;
  steadyEnd: number;
  /** An organ-style sample that also repeats an octave lower (see reference.ts). */
  subOctave: boolean;
  sounding: number;
  heard: number;
  readings: number;
  right: number;
  octave: number;
  /** Cents from the true pitch of every right-note reading. */
  errors: number[];
  /** The same, for readings whose whole frame lies in the steady part. */
  steadyErrors: number[];
  /** Wrong readings by semitones from the true note ("+12", "-7", ...). */
  wrong: Record<string, number>;
  shown: number;
  shownRight: number;
  /** Cents of the display from the true pitch, in the steady part, while it shows the right note. */
  shownErrors: number[];
}

/** Wobble above this is the sample's own vibrato or drift; its error is left out of the steady median. */
export const STEADY_WOBBLE = STEADY_CENTS;
const isSteady = (c: Case) => !(c.wobble > STEADY_WOBBLE);

export function score(
  heard: Heard,
  base: Omit<
    Case,
    | "sounding"
    | "heard"
    | "readings"
    | "right"
    | "octave"
    | "errors"
    | "steadyErrors"
    | "wrong"
    | "shown"
    | "shownRight"
    | "shownErrors"
  >,
  halfWindow: number,
): Case {
  const inSteady = (time: number) =>
    time - halfWindow >= base.steadyStart &&
    time + halfWindow <= base.steadyEnd;
  const result: Case = {
    ...base,
    sounding: heard.sounding,
    heard: heard.heard,
    readings: heard.readings.length,
    right: 0,
    octave: 0,
    errors: [],
    steadyErrors: [],
    wrong: {},
    shown: heard.shown.length,
    shownRight: 0,
    shownErrors: [],
  };
  for (const reading of heard.readings) {
    const off = reading.midi - base.trueMidi;
    if (off === 0) {
      result.right++;
      const error = cents(reading.hz, base.trueHz);
      result.errors.push(error);
      if (inSteady(reading.time)) result.steadyErrors.push(error);
    } else {
      if (off % 12 === 0) result.octave++;
      const key = off > 0 ? `+${off}` : String(off);
      result.wrong[key] = (result.wrong[key] ?? 0) + 1;
    }
  }
  for (const shown of heard.shown)
    if (shown.midi === base.trueMidi) {
      result.shownRight++;
      if (inSteady(shown.time))
        result.shownErrors.push(cents(shown.hz, base.trueHz));
    }
  return result;
}

function quantile(values: number[], q: number) {
  if (!values.length) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
}

export interface Summary {
  notes: number;
  readings: number;
  heardPct: number;
  rightPct: number;
  octavePct: number;
  otherPct: number;
  /** On steady notes, in their steady part: the detector's own error. */
  median: number;
  p95: number;
  worst: number;
  /** Every right-note reading of every note, attacks and vibrato included. */
  medianAll: number;
  shownRightPct: number;
  shownMedian: number;
}

export function summarize(cases: Case[]): Summary {
  const sum = (pick: (c: Case) => number) =>
    cases.reduce((s, c) => s + pick(c), 0);
  const readings = sum((c) => c.readings);
  const right = sum((c) => c.right);
  const octave = sum((c) => c.octave);
  const steady = cases.filter(isSteady);
  const abs = steady.flatMap((c) => c.steadyErrors.map(Math.abs));
  const all = cases.flatMap((c) => c.errors.map(Math.abs));
  const shownAbs = steady.flatMap((c) => c.shownErrors.map(Math.abs));
  const pct = (n: number, d: number) => (d ? (100 * n) / d : Number.NaN);
  return {
    notes: cases.length,
    readings,
    heardPct: pct(
      sum((c) => c.heard),
      sum((c) => c.sounding),
    ),
    rightPct: pct(right, readings),
    octavePct: pct(octave, readings),
    otherPct: pct(readings - right - octave, readings),
    median: quantile(abs, 0.5),
    p95: quantile(abs, 0.95),
    worst: abs.length ? abs.reduce((m, v) => Math.max(m, v), 0) : Number.NaN,
    medianAll: quantile(all, 0.5),
    shownRightPct: pct(
      sum((c) => c.shownRight),
      sum((c) => c.shown),
    ),
    shownMedian: quantile(shownAbs, 0.5),
  };
}

const fmt = (v: number, digits = 1) =>
  Number.isFinite(v) ? v.toFixed(digits) : "–";
const mark = (ok: boolean) => (ok ? "" : " ✗");

/** A summary as a table row; ✗ marks a number that misses the plan's target. */
function row(label: string, s: Summary) {
  return `| ${label} | ${s.notes} | ${s.readings} | ${fmt(s.heardPct)} | ${fmt(s.rightPct, 2)}${mark(s.rightPct >= TARGET.right)} | ${fmt(s.octavePct, 2)}${mark(s.octavePct < TARGET.octave)} | ${fmt(s.otherPct, 2)} | ${fmt(s.median, 2)}${mark(!Number.isFinite(s.median) || s.median <= TARGET.median)} | ${fmt(s.p95)} | ${fmt(s.worst)} | ${fmt(s.medianAll, 2)} | ${fmt(s.shownRightPct, 2)} | ${fmt(s.shownMedian, 2)} |`;
}

const HEADER = (first: string) =>
  `| ${first} | Notes | Readings | Heard % | Right note % | Octave slips % | Other wrong % | Median ¢ | 95th ¢ | Worst ¢ | Median ¢, all | Shown right % | Shown median ¢ |\n| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |`;

function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
}

const octaveOf = (midi: number) => Math.floor(midi / 12) - 1;
const register = (midi: number) =>
  `${octaveOf(midi)} (C${octaveOf(midi)}–B${octaveOf(midi)})`;

function table(
  first: string,
  groups: Map<string, Case[]>,
  order?: (a: string, b: string) => number,
) {
  const keys = [...groups.keys()].sort(order);
  return [
    HEADER(first),
    ...keys.map((k) => row(k, summarize(groups.get(k)!))),
  ].join("\n");
}

/** Rank: no reading at all first, then most wrong readings, then the largest median error. */
export function worstCases(cases: Case[], count = 10) {
  const badness = (c: Case) => {
    if (!c.readings) return [2, 0];
    const wrong = 1 - c.right / c.readings;
    const median = quantile(
      (c.steadyErrors.length ? c.steadyErrors : c.errors).map(Math.abs),
      0.5,
    );
    return [
      wrong > 0 ? 1 : 0,
      wrong > 0 ? wrong : Number.isFinite(median) ? median : 0,
    ];
  };
  return [...cases]
    .sort((a, b) => {
      const [ra, va] = badness(a);
      const [rb, vb] = badness(b);
      return rb! - ra! || vb! - va!;
    })
    .slice(0, count);
}

/** Cents of the true pitch from its own nearest note (not from the note in the file name). */
const ownCents = (c: Case) =>
  1200 * Math.log2(c.trueHz / (440 * 2 ** ((c.trueMidi - 69) / 12)));

function describeCase(c: Case, rank: number) {
  const wrong = Object.entries(c.wrong)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([off, n]) => `${off} st ×${n}`)
    .join(", ");
  const median = quantile(
    (c.steadyErrors.length ? c.steadyErrors : c.errors).map(Math.abs),
    0.5,
  );
  return `| ${rank} | ${c.label}${c.subOctave ? " (sub-octave)" : ""} | ${c.condition} | ${noteName(c.trueMidi)} ${ownCents(c) >= 0 ? "+" : ""}${fmt(ownCents(c))}¢ | ${c.readings} | ${c.readings ? fmt((100 * c.right) / c.readings) : "–"} | ${wrong || "–"} | ${fmt(median, 2)} | ${fmt(c.wobble)} |`;
}

/** The worst notes, each once (in its worst condition). */
export function worstTable(cases: Case[], count = 10, oncePerNote = false) {
  let worst = worstCases(cases, oncePerNote ? cases.length : count);
  if (oncePerNote) {
    const seen = new Set<string>();
    worst = worst
      .filter((c) => !seen.has(c.label) && !!seen.add(c.label))
      .slice(0, count);
  }
  return [
    "| # | Note | Condition | True pitch | Readings | Right % | Wrong readings (semitones off ×count) | Median ¢ | Wobble ¢ |",
    "| --: | --- | --- | --- | --: | --: | --- | --: | --: |",
    ...worst.map((c, i) => describeCase(c, i + 1)),
  ].join("\n");
}

/** Right note % / octave slips % by register, one column per condition. */
function registerGrid(cases: Case[]) {
  const conditions = [...new Set(cases.map((c) => c.condition))];
  const octaves = [...new Set(cases.map((c) => octaveOf(c.trueMidi)))].sort(
    (a, b) => a - b,
  );
  const cell = (group: Case[]) => {
    const s = summarize(group);
    return s.readings
      ? `${fmt(s.rightPct, 1)}${mark(s.rightPct >= TARGET.right)} / ${fmt(s.octavePct, 1)}${mark(s.octavePct < TARGET.octave)}`
      : "–";
  };
  return [
    `| Octave | ${conditions.join(" | ")} |`,
    `| --- | ${conditions.map(() => "---").join(" | ")} |`,
    ...octaves.map(
      (o) =>
        `| ${o} | ${conditions
          .map((k) =>
            cell(
              cases.filter(
                (c) => c.condition === k && octaveOf(c.trueMidi) === o,
              ),
            ),
          )
          .join(" | ")} |`,
    ),
  ].join("\n");
}

export function markdown(
  cases: Case[],
  meta: { mode: string; seconds: number; when: string },
) {
  const recorded = cases.filter((c) => c.source === "recorded");
  const synthetic = cases.filter((c) => c.source === "synthetic");
  const out: string[] = [
    `# Tuner bench report`,
    "",
    `${meta.when}, ${meta.mode} run, ${meta.seconds} s of each note. Right note, octave slips and median ¢ are`,
    `marked ✗ where they miss the plan's proposed target (right ≥ ${TARGET.right}%, slips < ${TARGET.octave}%, median ≤ ${TARGET.median}¢).`,
    `"Readings" are what \`lab.mic.onPitch\` gets; "Shown" is what the Chromatic Tuner's display shows after its`,
    `smoothing and note hold. Cents are measured from the note's true pitch, not from the nearest note. Median,`,
    `95th and worst ¢ cover readings in the steady part of notes whose own pitch holds within ${STEADY_WOBBLE}¢ (the`,
    `detector's error); "Median ¢, all" covers every right-note reading, attacks and vibrato included.`,
    "",
  ];
  if (recorded.length) {
    out.push(
      "## Recorded notes, by condition",
      "",
      table(
        "Condition",
        groupBy(recorded, (c) => c.condition),
      ),
      "",
    );
    const plain = recorded.filter((c) => !c.subOctave);
    if (plain.length < recorded.length)
      out.push(
        `Without the samples that also sound an octave lower (organ-style sub-octave, ${new Set(recorded.filter((c) => c.subOctave).map((c) => c.label)).size} of them, listed below):`,
        "",
        table(
          "Condition",
          groupBy(plain, (c) => c.condition),
        ),
        "",
        "The same without them, by register: right note % / octave slips %.",
        "",
        registerGrid(plain),
        "",
        "The same without them: the ten worst notes, each in its worst condition.",
        "",
        worstTable(plain, 10, true),
        "",
      );
    for (const [condition, group] of groupBy(recorded, (c) => c.condition)) {
      out.push(
        `## Recorded, ${condition}: by register`,
        "",
        table(
          "Octave",
          groupBy(group, (c) => register(c.trueMidi)),
          (a, b) => parseInt(a) - parseInt(b),
        ),
        "",
      );
      out.push(
        `## Recorded, ${condition}: by instrument`,
        "",
        table(
          "Instrument",
          groupBy(group, (c) => c.instrument),
        ),
        "",
      );
      out.push(
        `## Recorded, ${condition}: by instrument and register`,
        "",
        table(
          "Instrument · octave",
          groupBy(group, (c) => `${c.instrument} · ${octaveOf(c.trueMidi)}`),
        ),
        "",
      );
      out.push(
        `## Recorded, ${condition}: ten worst notes`,
        "",
        worstTable(group),
        "",
      );
    }
    out.push(
      "## Recorded, all conditions: ten worst",
      "",
      worstTable(recorded),
      "",
    );
    const clean = recorded.filter((c) => c.condition === "clean");
    const offPitch = clean
      .filter((c) => Math.abs(c.centsFromNamed) > 10)
      .sort((a, b) => Math.abs(b.centsFromNamed) - Math.abs(a.centsFromNamed));
    out.push(
      "## Samples not at the pitch their file name says (more than 10 cents)",
      "",
      "| Sample | Named | Measured | Cents | Wobble ¢ |",
      "| --- | --- | --- | --: | --: |",
      ...offPitch.map(
        (c) =>
          `| ${c.label} | ${noteName(c.trueMidi - Math.round(c.centsFromNamed / 100))} | ${noteName(c.trueMidi)} | ${fmt(c.centsFromNamed)} | ${fmt(c.wobble)} |`,
      ),
      "",
    );
    const wobbly = clean
      .filter((c) => c.wobble > 3)
      .sort((a, b) => b.wobble - a.wobble);
    const sub = clean.filter((c) => c.subOctave);
    out.push(
      "## Samples that also sound an octave lower",
      "",
      sub.length ? sub.map((c) => c.label).join(", ") : "None.",
      "",
    );
    out.push(
      "## Samples whose pitch moves (wobble over 3 cents: vibrato or a wandering pitch)",
      "",
      wobbly.length
        ? wobbly.map((c) => `${c.label} ${fmt(c.wobble)}¢`).join(", ")
        : "None.",
      "",
    );
  }
  if (synthetic.length) {
    out.push(
      "## Made-up tones, by timbre",
      "",
      table(
        "Timbre",
        groupBy(synthetic, (c) => c.instrument),
      ),
      "",
    );
    out.push(
      "## Made-up tones, by register",
      "",
      table(
        "Octave",
        groupBy(synthetic, (c) => register(c.trueMidi)),
        (a, b) => parseInt(a) - parseInt(b),
      ),
      "",
    );
    out.push("## Made-up tones: ten worst", "", worstTable(synthetic), "");
  }
  return out.join("\n");
}

/** A summary with its numbers rounded, NaN as null: for the JSON beside the report. */
function summaryJson(s: Summary) {
  const r = (v: number, digits: number) =>
    Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
  return {
    notes: s.notes,
    readings: s.readings,
    heardPct: r(s.heardPct, 1),
    rightPct: r(s.rightPct, 2),
    octaveSlipsPct: r(s.octavePct, 2),
    otherWrongPct: r(s.otherPct, 2),
    medianCents: r(s.median, 2),
    p95Cents: r(s.p95, 1),
    worstCents: r(s.worst, 1),
    medianCentsAll: r(s.medianAll, 2),
    shownRightPct: r(s.shownRightPct, 2),
    shownMedianCents: r(s.shownMedian, 2),
  };
}

/**
 * The report's main tables as data (no new measurements): recorded notes by condition, by condition and
 * octave, and by condition and instrument; made-up tones by timbre and by octave. Written beside the
 * Markdown report for scripts/bench/accuracy-data.ts.
 */
export function tunerJson(
  cases: Case[],
  meta: { mode: string; seconds: number; when: string },
) {
  const recorded = cases.filter((c) => c.source === "recorded");
  const synthetic = cases.filter((c) => c.source === "synthetic");
  const rows = <K extends object>(group: Case[], keyOf: (c: Case) => K) => {
    const groups = new Map<string, { key: K; cases: Case[] }>();
    for (const c of group) {
      const key = keyOf(c);
      const id = JSON.stringify(key);
      const entry = groups.get(id) ?? { key, cases: [] };
      entry.cases.push(c);
      groups.set(id, entry);
    }
    return [...groups.values()].map(({ key, cases: list }) => ({
      ...key,
      ...summaryJson(summarize(list)),
    }));
  };
  const byOctave = (a: { octave: number }, b: { octave: number }) =>
    a.octave - b.octave;
  return {
    mode: meta.mode,
    secondsPerNote: meta.seconds,
    when: meta.when,
    target: TARGET,
    steadyWobbleCents: STEADY_WOBBLE,
    recorded: {
      byCondition: rows(recorded, (c) => ({ condition: c.condition })),
      byConditionAndOctave: rows(recorded, (c) => ({
        condition: c.condition,
        octave: octaveOf(c.trueMidi),
      })).sort(byOctave),
      byConditionAndInstrument: rows(recorded, (c) => ({
        condition: c.condition,
        instrument: c.instrument,
      })),
    },
    synthetic: {
      byTimbre: rows(synthetic, (c) => ({ timbre: c.instrument })),
      byOctave: rows(synthetic, (c) => ({ octave: octaveOf(c.trueMidi) })).sort(
        byOctave,
      ),
    },
  };
}
