/**
 * The chord bench's numbers: each clip scored on each path, then summarised by instrument, by kind of
 * chord, and chord by chord.
 */
import type { Condition } from "../tuner/conditions";
import { QUALITIES, ROOTS, type Chord, type Instrument } from "./build";
import type { MicReading } from "./mic-path";

export interface MicScore {
  /** Readings judged. */
  readings: number;
  /** Readings whose vote named exactly the chord's pitch classes (Chord Change Minute says "That's C"). */
  right: number;
  /** Readings with a chord tone missing. */
  missing: number;
  /** Readings with a pitch class that isn't in the chord. */
  extra: number;
  /** The tool would have said it was right at least once. */
  ever: boolean;
  /** Semitones above the root of the tones heard that don't belong, and of those not heard. */
  extras: number[];
  misses: number[];
}

export function scoreMic(
  readings: MicReading[],
  c: Chord,
  from: number,
): MicScore {
  const want = new Set(c.classes);
  const out: MicScore = {
    readings: 0,
    right: 0,
    missing: 0,
    extra: 0,
    ever: false,
    extras: [],
    misses: [],
  };
  for (const reading of readings) {
    if (reading.at < from) continue;
    out.readings++;
    const heard = new Set(reading.present);
    const missed = c.classes.filter((pc) => !heard.has(pc));
    const extra = reading.present.filter((pc) => !want.has(pc));
    if (missed.length) out.missing++;
    if (extra.length) out.extra++;
    if (!missed.length && !extra.length) {
      out.right++;
      out.ever = true;
    }
    out.misses.push(...missed.map((pc) => (pc - c.root + 12) % 12));
    out.extras.push(...extra.map((pc) => (pc - c.root + 12) % 12));
  }
  return out;
}

export interface RecordingScore {
  notes: number;
  /** The label of the chart item that covers most of the clip ("" when the chart is empty). */
  chart: string;
  chartRight: boolean;
  rootRight: boolean;
  /** The name lab.theory.chordsIn gives the fullest group of notes ("" when none). */
  guess: string;
  guessRight: boolean;
}

export interface Case {
  chord: Chord;
  instrument: Instrument;
  condition: Condition;
  mic?: MicScore;
  recording?: RecordingScore;
}

export const FAMILIES = ["guitar", "piano"] as const;
export type Family = (typeof FAMILIES)[number];
export const familyOf = (instrument: Instrument): Family =>
  instrument === "piano" ? "piano" : "guitar";

const percent = (part: number, whole: number) =>
  whole ? (100 * part) / whole : null;
const show = (value: number | null, digits = 1) =>
  value === null ? "–" : value.toFixed(digits);

export function micSummary(cases: Case[]) {
  const scores = cases.flatMap((c) => (c.mic ? [c.mic] : []));
  const sum = (pick: (s: MicScore) => number) =>
    scores.reduce((total, s) => total + pick(s), 0);
  const readings = sum((s) => s.readings);
  return {
    chords: scores.length,
    readings,
    right: percent(
      sum((s) => s.right),
      readings,
    ),
    ever: percent(scores.filter((s) => s.ever).length, scores.length),
    missing: percent(
      sum((s) => s.missing),
      readings,
    ),
    extra: percent(
      sum((s) => s.extra),
      readings,
    ),
  };
}

export function recordingSummary(cases: Case[]) {
  const scores = cases.flatMap((c) => (c.recording ? [c.recording] : []));
  const count = (pick: (s: RecordingScore) => boolean) =>
    percent(scores.filter(pick).length, scores.length);
  return {
    chords: scores.length,
    chart: count((s) => s.chartRight),
    root: count((s) => s.rootRight),
    guess: count((s) => s.guessRight),
    empty: count((s) => s.chart === ""),
  };
}

function table(head: string[], rows: string[][], left = 1) {
  const align = head.map((_, i) => (i < left ? "---" : "---:"));
  return [head, align, ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
}

const INTERVALS = [
  "root",
  "b9",
  "9",
  "b3",
  "3",
  "4",
  "b5",
  "5",
  "#5",
  "6/bb7",
  "b7",
  "maj7",
];

function tally(values: number[], readings: number) {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([v, n]) => `${INTERVALS[v]} ${((100 * n) / readings).toFixed(1)}%`)
    .join(", ");
}

export function markdown(
  cases: Case[],
  info: { mode: string; when: string; roots: number[] },
) {
  const conditions = [...new Set(cases.map((c) => c.condition))];
  const instruments = [...new Set(cases.map((c) => c.instrument))];
  const of = (filter: (c: Case) => boolean) => cases.filter(filter);

  const summaryHead = [
    "Instrument",
    "Condition",
    "Chords",
    "Mic right %",
    "Mic ever right %",
    "Mic tone missing %",
    "Mic extra tone %",
    "Chart right %",
    "Chart root right %",
    "Chart empty %",
    "Guess right %",
  ];
  const summaryRow = (label: string, condition: string, list: Case[]) => {
    const mic = micSummary(list);
    const rec = recordingSummary(list);
    return [
      label,
      condition,
      String(mic.chords),
      show(mic.right),
      show(mic.ever),
      show(mic.missing),
      show(mic.extra),
      rec.chords ? show(rec.chart) : "–",
      rec.chords ? show(rec.root) : "–",
      rec.chords ? show(rec.empty) : "–",
      rec.chords ? show(rec.guess) : "–",
    ];
  };
  const summary = [
    ...instruments.flatMap((instrument) =>
      conditions.map((condition) =>
        summaryRow(
          instrument,
          condition,
          of((c) => c.instrument === instrument && c.condition === condition),
        ),
      ),
    ),
    ...conditions.map((condition) =>
      summaryRow(
        "all",
        condition,
        of((c) => c.condition === condition),
      ),
    ),
  ];

  const clean = of((c) => c.condition === "clean");
  const families = FAMILIES.filter((f) =>
    clean.some((c) => familyOf(c.instrument) === f),
  );
  const byQuality = QUALITIES.flatMap((q) => {
    const list = clean.filter((c) => c.chord.quality.suffix === q.suffix);
    if (!list.length) return [];
    return [
      [
        `${q.name} (${q.suffix || "no suffix"})`,
        ...families.flatMap((family) => {
          const part = list.filter((c) => familyOf(c.instrument) === family);
          const rec = recordingSummary(part);
          return [
            show(micSummary(part).right),
            show(rec.chart),
            show(rec.guess),
          ];
        }),
      ],
    ];
  });

  const qualities = QUALITIES.filter((q) =>
    clean.some((c) => c.chord.quality.suffix === q.suffix),
  );
  const grid = (cell: (list: Case[]) => string) =>
    table(
      ["Root", ...qualities.map((q) => q.suffix || "maj")],
      info.roots.map((root) => [
        ROOTS[root]!,
        ...qualities.map((q) =>
          cell(
            clean.filter(
              (c) =>
                c.chord.root === root && c.chord.quality.suffix === q.suffix,
            ),
          ),
        ),
      ]),
    );
  const micGrid = grid((list) =>
    families
      .map((family) =>
        show(
          micSummary(list.filter((c) => familyOf(c.instrument) === family))
            .right,
          0,
        ),
      )
      .join(" / "),
  );
  const chartGrid = grid((list) =>
    families
      .map((family) => {
        const part = list.filter(
          (c) => familyOf(c.instrument) === family && c.recording,
        );
        if (!part.length) return "–";
        const right = part.filter((c) => c.recording!.chartRight).length;
        if (family === "piano")
          return right ? "✓" : part[0]!.recording!.chart || "none";
        return `${right}/${part.length}`;
      })
      .join(" · "),
  );

  const wrong = new Map<string, number>();
  for (const c of cases)
    if (c.recording && !c.recording.chartRight) {
      const key = `${c.chord.name} → ${c.recording.chart || "none"}`;
      wrong.set(key, (wrong.get(key) ?? 0) + 1);
    }
  const worstWrong = [...wrong]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 25)
    .map(([key, n]) => `${key} ×${n}`)
    .join(", ");

  const heard = (family: Family) => {
    const list = clean.filter((c) => familyOf(c.instrument) === family);
    const readings = micSummary(list).readings;
    return {
      extra: tally(
        list.flatMap((c) => c.mic?.extras ?? []),
        readings,
      ),
      missing: tally(
        list.flatMap((c) => c.mic?.misses ?? []),
        readings,
      ),
    };
  };

  return `# Chord bench report (${info.mode}, ${info.when})

Mic path: the app's 8192-point spectrum every 80 ms, \`chordPitches\`, then Chord Change Minute's vote
of two readings in three. Chart and guess: Basic Pitch notes into \`lab.theory.chordTimeline\` and
\`lab.theory.chordsIn\`. "Right" is the exact chord (root and kind); the mic's "right" is exactly the
chord's pitch classes.

## By instrument and condition

${table(summaryHead, summary, 2)}

## By kind of chord, clean

Right %, ${families.map((f) => `${f}: mic, chart, guess`).join("; ")}.

${table(
  [
    "Kind",
    ...families.flatMap((f) => [`${f} mic`, `${f} chart`, `${f} guess`]),
  ],
  byQuality,
)}

## Chord by chord, clean: the mic path

Readings right %, ${families.join(" / ")}.

${micGrid}

## Chord by chord, clean: the chart

${families.map((f) => (f === "piano" ? "Piano: ✓, or what it was named." : "Guitars named right of three.")).join(" ")}

${chartGrid}

## What the chart says instead (all conditions)

${worstWrong || "Every chord was named right."}

## What the mic path hears wrong, clean

${families
  .map((family) => {
    const h = heard(family);
    return `- ${family}: tones that don't belong (share of readings) ${h.extra || "none"}; chord tones not heard ${h.missing || "none"}.`;
  })
  .join("\n")}
`;
}
