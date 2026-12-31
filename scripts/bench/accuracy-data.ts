/**
 * Writes apps/web/src/accuracy/accuracy-data.json, the numbers the public accuracy page shows, from the
 * listening bench's own output (docs/features/tools/listening-bench.md). Nothing here is measured or estimated:
 * every figure is copied from a bench run, so the page can only show what the bench measured.
 *
 *   npm run accuracy:data
 *
 * Reads:
 *   .cache/listening-bench/latency/<ACCURACY_LATENCY_SECONDS, default 60>s/*.json  (npm run listen:latency)
 *   .cache/listening-bench/tuner-report.json, else tuner-report-short.json          (npm run listen:tuner)
 * The file's own test (apps/web/src/accuracy/accuracy-data.test.ts) checks its shape and that every
 * timing entry's "after measuring" numbers are inside the tolerance the page claims.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BEFORE_FAULT_MIN_MS,
  DRIFT_LIMIT_MS_PER_MIN,
  DRIFT_SIGMAS,
  MEASURE_EXACT_LIMIT_MS,
  MEASURE_JITTER_LIMIT_MS,
  STEADY_PERSON_JITTER_MS,
  TAP_MEDIAN_LIMIT_MS,
  TAP_P95_LIMIT_MS,
  VISUAL_MEDIAN_LIMIT_MS,
  VISUAL_P95_LIMIT_MS,
  driftAllowance,
} from "../../tests/bench/clock/latency";
import { readLatencyRuns } from "../../tests/bench/clock/latency-report";
import type { tunerJson } from "../../tests/bench/tuner/report";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const BENCH = join(ROOT, ".cache/listening-bench");
const OUT = join(ROOT, "apps/web/src/accuracy/accuracy-data.json");
const LATENCY_SECONDS = Number(process.env.ACCURACY_LATENCY_SECONDS ?? 60);

const round = (v: number | null | undefined, digits = 1) =>
  typeof v === "number" && Number.isFinite(v)
    ? Number(v.toFixed(digits))
    : null;

function fail(message: string): never {
  console.error(`accuracy-data: ${message}`);
  process.exit(1);
}

// ---------- Timing (the latency bench) ----------

const latencyDir = join(BENCH, "latency", `${LATENCY_SECONDS}s`);
const runs = readLatencyRuns(latencyDir);
if (!runs.length)
  fail(
    `no latency runs in ${latencyDir}. Run \`npm run listen:latency\` first (or set ACCURACY_LATENCY_SECONDS).`,
  );

const timing = runs.map((r) => ({
  output: r.output,
  kind: r.kind,
  simulatedLatencyMs: r.simulatedMs,
  browserReported: {
    outputLatencyMs: round(r.browser.outputLatencyMs),
    baseLatencyMs: round(r.browser.baseLatencyMs),
    sdkUsedBeforeMeasuringMs: round(r.browser.sdkGuessMs),
  },
  beforeMeasuring: {
    tapMedianErrorMs: round(r.before.taps.medianMs),
    tapBeatsMatched: r.before.taps.matched,
    tapBeats: r.before.taps.beats,
    visualMedianErrorMs: round(r.before.visual.medianMs),
  },
  measured: {
    exactTaps: {
      offsetMs: r.measure.exact.offsetMs,
      errorMs: r.measure.exact.errorMs,
      spreadMs: r.measure.exact.spreadMs,
    },
    steadyPerson: {
      jitterMs: r.measure.jittered.jitterMs,
      offsetMs: r.measure.jittered.offsetMs,
      errorMs: r.measure.jittered.errorMs,
      spreadMs: r.measure.jittered.spreadMs,
    },
  },
  afterMeasuring: {
    tapMedianAbsErrorMs: round(r.after.taps.medianAbsMs),
    tapP95AbsErrorMs: round(r.after.taps.p95AbsMs),
    tapBeatsMatched: r.after.taps.matched,
    tapBeats: r.after.taps.beats,
    visualMedianAbsErrorMs: round(r.after.visual.medianAbsMs),
    visualP95AbsErrorMs: round(r.after.visual.p95AbsMs),
    visualMedianErrorMs: round(r.after.visual.medianMs),
    visualDriftMsPerMinute: round(r.after.visual.driftMsPerMinute, 2),
    visualDriftStandardErrorMsPerMinute: round(
      r.after.visual.driftSeMsPerMinute,
      2,
    ),
    visualDriftAllowedMsPerMinute: round(driftAllowance(r.after.visual), 2),
    flashes: r.after.visual.count,
  },
  keptAfterReload: r.kept.measured && r.kept.offsetMs === r.kept.expectedMs,
  benchDispatchJitter: {
    medianMs: round(r.dispatch.medianMs, 2),
    p95Ms: round(r.dispatch.p95Ms, 2),
    taps: r.dispatch.count,
  },
}));

// ---------- Tuner ----------

type TunerJson = ReturnType<typeof tunerJson>;
const tunerPath = [
  join(BENCH, "tuner-report.json"),
  join(BENCH, "tuner-report-short.json"),
].find(existsSync);
if (!tunerPath)
  fail(
    "no tuner-report.json. Run `npm run listen:tuner` (or the short `npx vitest run tests/bench/tuner.test.ts`) first.",
  );
const tunerRun = JSON.parse(readFileSync(tunerPath, "utf8")) as TunerJson;

const tuner = {
  run: tunerRun.mode,
  secondsPerNote: tunerRun.secondsPerNote,
  measuredAt: tunerRun.when,
  targets: {
    rightNotePct: tunerRun.target.right,
    octaveSlipsBelowPct: tunerRun.target.octave,
    medianCents: tunerRun.target.median,
  },
  notes:
    "Recorded notes: the band's own instrument samples (30 instruments); made-up tones: every semitone from A0 to C8 in five timbres. Cents are from each note's true pitch, measured from the file. Median, 95th and worst cents cover the steady part of notes whose own pitch holds within " +
    `${tunerRun.steadyWobbleCents} cents; right note and octave slips count every reading.`,
  conditions: [
    { name: "clean", description: "The recording as it is." },
    {
      name: "room noise",
      description: "Pink noise 20 dB below the note's steady level.",
    },
    {
      name: "click",
      description:
        "The app's own metronome beep at 120 BPM, as loud as the note's peaks, as when the metronome plays through a speaker next to the microphone.",
    },
    {
      name: "phone mic",
      description:
        "A stand-in for a phone's microphone: little below 150 Hz and little above 7 kHz. An assumption, not a measured phone.",
    },
  ],
  recorded: {
    byCondition: tunerRun.recorded.byCondition,
    byConditionAndOctave: tunerRun.recorded.byConditionAndOctave,
    byInstrumentClean: tunerRun.recorded.byConditionAndInstrument.filter(
      (row) => row.condition === "clean",
    ),
  },
  synthetic: tunerRun.synthetic,
  cantSee: [
    "A real microphone, room or phone: the sounds are fed to the pitch code directly, and the phone microphone is a filter standing in for one until a real phone is measured.",
    "Real players: the recorded notes are the app's own samples, one or two takes per note; a singer's or a string player's vibrato is measured at its centre and left out of the cents columns.",
    "Noise other than the three made here (pink noise, the app's click, the phone-mic filter).",
  ],
};

// ---------- The file ----------

/** What the app allowed for before measuring, said from what the run recorded (not assumed). */
function beforeMeasuringLimit() {
  const b = runs[0]!.browser;
  const used = round(b.sdkGuessMs);
  const output = round(b.outputLatencyMs);
  const base = round(b.baseLatencyMs);
  const stand =
    "The test browser's output is a stand-in: its reported delays are not those of any real device.";
  if (output !== null && used !== null && output - used > 1)
    return `Before measuring, the app allowed for ${used} ms, the browser's smaller "base" delay${base === used ? "" : ` (${base} ms)`}, not the ${output} ms output delay the same browser reports, so unmeasured timing is off by the output's whole delay less ${used} ms. ${stand}`;
  return `Before measuring, the app allows for the delay the browser reports (${used} ms here); real outputs, Bluetooth above all, are often later than browsers report, and Safari reports none. ${stand}`;
}

const first = runs[0]!;
const commit = execSync("git rev-parse --short HEAD", { cwd: ROOT })
  .toString()
  .trim();
const measuredOn =
  first.when.slice(0, 10) || new Date().toISOString().slice(0, 10);

const data = {
  measuredOn,
  commit,
  environment: {
    browser: `${first.browser.name} ${first.browser.version}`,
    description: "muted headless Chromium on macOS",
    latencyPlaySeconds: first.seconds,
    latencyMeasurementClicks:
      "4 lead-in clicks, then 8 that count, 0.6 s apart",
    tunerRun: `${tunerRun.mode} run, ${tunerRun.secondsPerNote} s of each note`,
    audioClockStepMs: round(first.browser.clockStepMs, 2),
    screenFrameMs: round(first.browser.frameMs, 1),
  },
  tuner,
  timing: {
    tool: "Timing Trainer (Silent bars, tap input, 80 BPM, one bar of clicks and one silent)",
    simulated: true,
    tolerance: {
      measuredOffsetExactTapsMs: MEASURE_EXACT_LIMIT_MS,
      measuredOffsetSteadyPersonMs: MEASURE_JITTER_LIMIT_MS,
      steadyPersonJitterMs: STEADY_PERSON_JITTER_MS,
      tapMedianAbsErrorMs: TAP_MEDIAN_LIMIT_MS,
      tapP95AbsErrorMs: TAP_P95_LIMIT_MS,
      visualMedianAbsErrorMs: VISUAL_MEDIAN_LIMIT_MS,
      visualP95AbsErrorMs: VISUAL_P95_LIMIT_MS,
      visualDriftMsPerMinute: DRIFT_LIMIT_MS_PER_MIN,
      visualDriftStandardErrors: DRIFT_SIGMAS,
      beforeMeasuringFaultSeenMs: BEFORE_FAULT_MIN_MS,
    },
    outputs: timing,
  },
  limits: [
    `The speakers and headphones are simulated. The test browser has no speakers: a listener is assumed to hear each click a fixed time late (12 ms for wired headphones, 30 ms for a speaker, 150, 200 and 250 ms for Bluetooth) and to tap then. The taps were made by a program inside the page, each within ${Math.ceil(Math.max(...runs.map((r) => r.dispatch.maxMs)))} ms after its moment. The delays are typical figures, not measurements of real devices.`,
    "Real Bluetooth delay differs from one pair of headphones to the next, and can change during a session (when the connection or the codec changes). A measurement is only right for the headphones and the moment it was made.",
    "People's taps vary, and most people tap slightly ahead of the beat. The measurement takes the median of eight taps, so it includes that habit on purpose: afterwards, your own on-time tap reads as on time. It also means a measurement made by someone else will not quite fit you.",
    "The simulated taps are exact or scattered by up to 15 ms; a real person's scatter can be larger, and then the measurement is less exact.",
    "Beat lights can only change when the screen refreshes (every 16.7 ms at 60 Hz) and the animation timer fires up to 8 ms early, so even a perfectly timed light can be up to about 8 ms early or one frame late.",
    beforeMeasuringLimit(),
    "A beat light counts as shown when the page runs it; the time the screen itself takes to light up is not measured.",
    "The tuner figures are for the app's own recorded instrument samples and made-up tones, fed straight to the pitch code, with noise, a click and a filter standing in for a phone's microphone. A real room, a real microphone and a real player are not part of them.",
    `All the figures come from one computer and one browser (${first.browser.name} ${first.browser.version}, muted and headless, on macOS). Other devices and browsers, Safari and phones included, were not measured here.`,
  ],
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(
  `accuracy-data: wrote ${OUT.replace(ROOT, "")} from ${runs.length} latency runs (${LATENCY_SECONDS} s) and ${tunerPath.replace(ROOT, "")}`,
);
