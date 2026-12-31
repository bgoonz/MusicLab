/** The latency bench's runs (one JSON per simulated output) and its report table. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { TapScore, VisualScore } from "./latency";

export interface LatencyPhase {
  /** lab.timing.offset during the phase, ms (the browser's guess before measuring). */
  offsetMs: number;
  /** The tool's computed tap times (lab.clock.inputTime() at each tap) against the beats. */
  taps: TapScore;
  /** The tool's own per-beat offsets (lab.score.drift, 200 ms window): beats scored, beats with no tap paired. */
  tool: {
    beats: number;
    unpaired: number;
    medianAbsMs: number;
    p95AbsMs: number;
    medianMs: number;
  } | null;
  /** Beat lights against the heard click (beat time + L). */
  visual: VisualScore;
  /** Seconds of play after the count-in. */
  seconds: number;
}

export interface LatencyMeasurement {
  ok: boolean;
  offsetMs: number | null;
  /** offsetMs − L. */
  errorMs: number | null;
  spreadMs: number | null;
  heard: number | null;
  /** The scatter added to each tap (± ms, uniform, seeded); 0 since the app checks the sound itself. */
  jitterMs: number;
  seed: number;
  limitMs: number;
  /** How the check was started: the tool's Check timing button, or lab.timing.measure() when the button didn't. */
  opened?: string;
  /** lab.timing.kind once the measurement was applied (the browser names the simulated output). */
  kindAfter?: string;
}

export interface LatencyRun {
  output: string;
  kind: string;
  /** The simulated delay L, ms. */
  simulatedMs: number;
  seconds: number;
  browser: {
    name: string;
    version: string;
    outputLatencyMs: number | null;
    baseLatencyMs: number | null;
    /** What the SDK used before measuring (lab.timing.offset), ms. */
    sdkGuessMs: number;
    /** How far the audio clock moves at a time, as the page sees it, ms (median step). */
    clockStepMs: number | null;
    /** Median time between animation frames, ms. */
    frameMs: number | null;
  };
  before: LatencyPhase;
  /**
   * The app's automatic sound check, twice: `jittered` is the first (the name is from the tap measurement,
   * with a steady person's scatter, that it replaced; scripts/bench/accuracy-data.ts reads it), `exact` the second,
   * which is kept.
   */
  measure: { exact: LatencyMeasurement; jittered: LatencyMeasurement };
  after: LatencyPhase;
  /** After a reload: did the app hand the exact measurement back? */
  kept: {
    measured: boolean;
    offsetMs: number;
    expectedMs: number | null;
    /** lab.timing.kind after the reload. */
    kind?: string;
    /** What the app stored (localStorage practice-lab:output-offsets): each key and its kind. */
    stored?: { key: string; kind: string; offsetMs: number }[];
  };
  /** How late the bench's own taps went out after their targets, over every tap of the run. */
  dispatch: { count: number; medianMs: number; p95Ms: number; maxMs: number };
  limits: Record<string, number>;
  /** Each assertion: its limit, the measured value, and whether it held (null: skipped, with why). */
  checks: {
    what: string;
    limit: string;
    value: string;
    pass: boolean | null;
    note?: string;
  }[];
  when: string;
}

const ORDER = [
  "speaker",
  "wired",
  "bluetooth-150",
  "bluetooth-200",
  "bluetooth-250",
];

export function readLatencyRuns(dir: string): LatencyRun[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as LatencyRun)
    .sort((a, b) => ORDER.indexOf(a.output) - ORDER.indexOf(b.output));
}

const f = (v: number | null | undefined, digits = 1) =>
  typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "–";
const signed = (v: number | null | undefined, digits = 1) =>
  typeof v === "number" && Number.isFinite(v)
    ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}`
    : "–";

export function latencyMarkdown(runs: LatencyRun[]) {
  const first = runs[0];
  const lines = [
    "# Latency bench report",
    "",
    `${first?.when ?? ""}. ${first?.browser.name ?? ""} ${first?.browser.version ?? ""}, muted headless. Each play phase ${first?.seconds ?? "?"} s after the count-in.`,
    "",
    "The outputs are simulated: nothing delays the audio. The simulated listener hears each click at its",
    "scheduled audio time plus L and taps then; beat lights are scored against that moment. Errors are",
    "signed medians (positive = late) unless marked |…|. Measured offsets: the app's automatic sound",
    "check, twice (its chirps reach the microphone L late); the second is kept.",
    "",
    "| Output | L ms | Browser reports (output / base) ms | SDK used before ms | Before: tap median ms | Before: visual median ms | Check again ms (error) | First check ms (error, spread) | After: tap |median| / 95th ms | After: visual |median| / 95th ms | Visual drift ms/min (± SE) | Kept after reload | Bench dispatch median / 95th ms |",
    "| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --- | --: |",
  ];
  for (const r of runs) {
    const m = r.measure;
    lines.push(
      `| ${r.output} | ${r.simulatedMs} | ${f(r.browser.outputLatencyMs)} / ${f(r.browser.baseLatencyMs)} | ${f(r.browser.sdkGuessMs)} | ${signed(r.before.taps.medianMs)} (${r.before.taps.matched}/${r.before.taps.beats}) | ${signed(r.before.visual.medianMs)} | ${f(m.exact.offsetMs, 0)} (${signed(m.exact.errorMs, 0)}) | ${f(m.jittered.offsetMs, 0)} (${signed(m.jittered.errorMs, 0)}, ${f(m.jittered.spreadMs)}) | ${f(r.after.taps.medianAbsMs)} / ${f(r.after.taps.p95AbsMs)} | ${f(r.after.visual.medianAbsMs)} / ${f(r.after.visual.p95AbsMs)} | ${signed(r.after.visual.driftMsPerMinute, 2)} (± ${f(r.after.visual.driftSeMsPerMinute, 2)}) | ${r.kept.measured && r.kept.offsetMs === r.kept.expectedMs ? `yes, ${r.kept.offsetMs} ms` : `**no** (${r.kept.measured ? `${r.kept.offsetMs} ms` : "not measured"})`} | ${f(r.dispatch.medianMs, 2)} / ${f(r.dispatch.p95Ms, 2)} |`,
    );
  }
  lines.push(
    "",
    "## The tool's own score (lab.score.drift, its per-beat offsets; 200 ms window)",
    "",
    "| Output | Before: beats scored, unpaired | Before: median ms | After: beats scored, unpaired | After: |median| / 95th ms |",
    "| --- | --: | --: | --: | --: |",
  );
  for (const r of runs)
    lines.push(
      `| ${r.output} | ${r.before.tool ? `${r.before.tool.beats}, ${r.before.tool.unpaired}` : "no cycle scored"} | ${signed(r.before.tool?.medianMs)} | ${r.after.tool ? `${r.after.tool.beats}, ${r.after.tool.unpaired}` : "no cycle scored"} | ${f(r.after.tool?.medianAbsMs)} / ${f(r.after.tool?.p95AbsMs)} |`,
    );
  lines.push("", "## Checks", "");
  for (const r of runs)
    for (const c of r.checks)
      lines.push(
        `- ${r.output}: ${c.what}: ${c.value} (limit ${c.limit}) ${c.pass === null ? `skipped${c.note ? `: ${c.note}` : ""}` : c.pass ? "pass" : "**FAIL**"}`,
      );
  return lines.join("\n") + "\n";
}
