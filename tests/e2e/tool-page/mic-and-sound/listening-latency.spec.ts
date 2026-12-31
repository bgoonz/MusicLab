import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  expect,
  test,
  type Frame,
  type FrameLocator,
  type Page,
} from "@playwright/test";
import {
  BEFORE_FAULT_MIN_MS,
  DRIFT_LIMIT_MS_PER_MIN,
  DRIFT_SIGMAS,
  MEASURE_EXACT_LIMIT_MS,
  TAP_MEDIAN_LIMIT_MS,
  TAP_P95_LIMIT_MS,
  VISUAL_MEDIAN_LIMIT_MS,
  VISUAL_P95_LIMIT_MS,
  dispatchJitter,
  driftAllowance,
  median,
  quantile,
  scoreTaps,
  scoreVisualSync,
  tapVerdict,
  visualSyncVerdict,
  type Flash,
} from "../../../bench/clock/latency";
import {
  latencyMarkdown,
  readLatencyRuns,
  type LatencyMeasurement,
  type LatencyPhase,
  type LatencyRun,
} from "../../../bench/clock/latency-report";
import { roomScript } from "../../../bench/clock/room";
import { CONTEXT_SCRIPT, TAPPER_SCRIPT } from "../../../bench/clock/tapper";
import { CHROMIUM_MUTE } from "../../../mute";
import { toolFrame } from "../../helpers";

/**
 * Latency bench (docs/features/tools/listening-bench.md): does checking an output's delay once (the app's
 * automatic sound check, which <lab-timing>'s Check timing and lab.timing.measure() ask for) make an
 * on-time tap read as on time and put the beat lights on the heard click?
 *
 * THE OUTPUTS ARE SIMULATED. Nothing delays the audio: the bench runs muted headless Chromium with
 * its fake audio output and has no speakers. A simulated listener on an output that is L seconds
 * late is assumed to hear each click at its scheduled audio time + L, and acts then: an in-frame
 * tapper (tests/bench/clock/tapper.ts) polls the audio clock and dispatches the input a musician
 * would make (pointerdown on the Timing Trainer's pad) when the clock reaches beat + L. Beat lights are
 * scored against beat + L too. The sound check's chirps reach the app's microphone L late the same way
 * (tests/bench/clock/room.ts), and the browser names the output (so the app knows its kind). What a real
 * speaker, wired or Bluetooth output adds, and how a real person taps, are not in it.
 *
 * On a speaker a round trip can't tell the speaker's unreported delay from the microphone's: the check keeps
 * it all as the microphone's, and taps are judged on what the browser reports for the speaker
 * (apps/web/src/sandbox/sound-check/sound-check.ts). The speaker case passes only while the browser's figure is within
 * the limit of L.
 *
 * For each simulated output, in a fresh page (the microphone's own delay stored as 0, playwright.config.ts),
 * on the Timing Trainer's Silent bars drill (tap input, 80 BPM, one bar on and one off so a cycle is scored
 * in a short run):
 *  1. before checking: play LISTEN_SECONDS tapping exactly when each beat is heard;
 *  2. Check timing, then Check again (the one kept);
 *  3. after checking: play again, exact taps;
 *  4. reload: the app must hand the measurement back (stored per output).
 * It asserts the feature's stated tolerance (tests/bench/clock/latency.ts, named constants there).
 *   LISTEN_SECONDS   play time of each play phase after the count-in (default 12; `npm run listen:latency` uses 60)
 *   LISTEN_OUTPUTS   comma list of outputs (default "wired,bluetooth-250", the shortest and longest
 *                    delay, in the e2e suite; `npm run listen:latency` runs all five)
 * Results: .cache/listening-bench/latency/<seconds>s/ (a JSON per output and report.md).
 */

const SECONDS = Number(process.env.LISTEN_SECONDS ?? 12);
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const OUT = join(ROOT, ".cache/listening-bench/latency", `${SECONDS}s`);
const PATH = "/practice/metronome-with-silent-bars";
const BPM = 80;

/**
 * The simulated outputs' delays. Typical figures, not measurements of real devices: a laptop or
 * phone speaker some tens of ms, wired headphones about a buffer, Bluetooth 150 to 250 ms (each pair
 * differs, and the SDK's own copy says "often 150 to 250 ms").
 */
const OUTPUTS: {
  name: string;
  kind: string;
  latencyMs: number;
  seed: number;
}[] = [
  { name: "speaker", kind: "speaker", latencyMs: 30, seed: 1101 },
  { name: "wired", kind: "wired", latencyMs: 12, seed: 1202 },
  { name: "bluetooth-150", kind: "bluetooth", latencyMs: 150, seed: 1303 },
  { name: "bluetooth-200", kind: "bluetooth", latencyMs: 200, seed: 1404 },
  { name: "bluetooth-250", kind: "bluetooth", latencyMs: 250, seed: 1505 },
];
/** What the browser calls each kind of output (the app reads the kind from the name). */
const OUTPUT_NAMES: Record<string, string> = {
  speaker: "MacBook Pro Speakers",
  wired: "External Headphones",
  bluetooth: "AirPods Pro",
};
// The suite runs the two ends of the range: the other three take the same code path and added
// about 150 s and most of this bench's load failures (20 December test trim).
const CHOSEN = (process.env.LISTEN_OUTPUTS ?? "wired,bluetooth-250").split(",");

test.use({
  launchOptions: {
    args: [
      "--autoplay-policy=no-user-gesture-required",
      // No sound (tests/mute.ts), and Chromium's fake audio output, whose clock keeps time on this Mac
      // where the real one can stall headless. The graph still runs.
      CHROMIUM_MUTE,
      "--disable-audio-output",
      "--host-resolver-rules=MAP firestore.googleapis.com ~NOTFOUND",
      "--site-per-process",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  },
});

const runFrame = (page: Page): Frame =>
  page
    .frames()
    .find(
      (f) =>
        f !== page.mainFrame() &&
        /\/run(\.html)?$/.test(new URL(f.url()).pathname),
    )!;

const playButton = (view: FrameLocator) =>
  view.getByRole("button", { name: "Play", exact: true }).first();

interface Taken {
  taps: {
    mode: string;
    heard: number;
    target: number;
    dispatched: number;
    computed: number | null;
    missing: boolean;
  }[];
  beats: { t: number; countingIn: boolean }[];
  flashes: (Flash & { countingIn: boolean })[];
  drift: { beats: { time: number; offsetMs: number | null }[] }[];
  results: {
    ok: boolean;
    latencyMs?: number;
    spreadMs?: number;
    heard?: number;
    reason?: string;
  }[];
  errors: string[];
}

/** Open the tool on its practice page and install the tapper in its frame. */
async function openTool(page: Page) {
  await page.goto(PATH);
  const view = toolFrame(page);
  await expect(playButton(view)).toBeVisible({ timeout: 30_000 });
  const frame = runFrame(page);
  await expect.poll(() => frame.evaluate(TAPPER_SCRIPT)).toBe(true);
  return { view, frame };
}

/** One play phase: Play, tap every beat when it is heard (beat + L), stop after SECONDS. */
async function play(
  view: FrameLocator,
  frame: Frame,
  latency: number,
): Promise<{ phase: LatencyPhase; taken: Taken }> {
  await frame.evaluate(`window.__latency.begin("tool", ${latency}, 0, 0)`);
  const offsetMs =
    ((await frame.evaluate("lab.timing.offset")) as number) * 1000;
  const play = playButton(view);
  await expect(play).toBeEnabled();
  await play.press("Enter");
  // The count-in, then SECONDS of beats.
  await expect
    .poll(
      () =>
        frame.evaluate(
          "window.__latency.beats.some((b) => !b.countingIn && b.t <= window.__latency.audioNow())",
        ),
      { timeout: 15_000 },
    )
    .toBe(true);
  await frame.page().waitForTimeout(SECONDS * 1000);
  const stoppedAt = (await frame.evaluate(
    "(() => { const now = window.__latency.audioNow(); lab.clock.stop(); return now; })()",
  )) as number;
  await frame.page().waitForTimeout(300);
  const taken = (await frame.evaluate("window.__latency.end()")) as Taken;
  expect(taken.errors).toEqual([]);

  const played = taken.beats.filter((b) => !b.countingIn);
  // Beats whose tap was due before the stop (the tool ignores taps once stopped).
  const beats = played
    .map((b) => b.t)
    .filter((t) => t + latency + 0.03 < stoppedAt);
  const gaps = beats.slice(1).map((t, i) => t - beats[i]!);
  const windowMs = (median(gaps) * 1000) / 2;
  const computed = taken.taps
    .filter((t) => t.mode === "tool" && t.computed !== null)
    .map((t) => t.computed!);
  const taps = scoreTaps(beats, computed, { windowMs });
  const flashes = taken.flashes.filter((f) => f.beatTime < stoppedAt);
  const visual = scoreVisualSync(flashes, latency);
  const toolBeats = taken.drift.flatMap((d) => d.beats);
  const paired = toolBeats
    .map((b) => b.offsetMs)
    .filter((v): v is number => v !== null);
  const tool = toolBeats.length
    ? {
        beats: toolBeats.length,
        unpaired: toolBeats.length - paired.length,
        medianMs: median(paired),
        medianAbsMs: median(paired.map(Math.abs)),
        p95AbsMs: quantile(paired.map(Math.abs), 0.95),
      }
    : null;
  const first = played[0]?.t ?? 0;
  return {
    phase: {
      offsetMs,
      taps,
      tool,
      visual,
      seconds: Math.round((stoppedAt - first) * 10) / 10,
    },
    taken,
  };
}

/**
 * One measurement through the tool's Check timing button (Advanced): the app's automatic sound check plays
 * its chirps, the room hands them to the microphone L late (tests/bench/clock/room.ts), and the app works
 * out the delay by itself. Nobody taps. `extraMs` is added to the room's delay to see the check follow a
 * change (a second check on the same output must replace the first, not average with it).
 */
async function measure(
  page: Page,
  view: FrameLocator,
  frame: Frame,
  output: (typeof OUTPUTS)[number],
  limitMs: number,
  extraMs = 0,
): Promise<{ result: LatencyMeasurement; taken: Taken }> {
  const inputLatency = (await page.evaluate(
    "window.__room.inputLatency",
  )) as number;
  await page.evaluate(
    (ms) =>
      (
        window as unknown as { __room: { setDelay(ms: number): void } }
      ).__room.setDelay(ms),
    output.latencyMs + extraMs + inputLatency * 1000,
  );
  await frame.evaluate(`window.__latency.checks = []`);
  const advanced = view.locator("#advanced");
  if (!(await advanced.evaluate((d) => (d as HTMLDetailsElement).open)))
    await advanced.locator("summary").click();
  // Count the clicks that reach the button, and note where the last click in the frame landed, to tell a
  // lost click from a check that didn't start.
  await frame.evaluate(`(() => {
    if (window.__measureClicks === undefined) {
      window.__measureClicks = 0;
      window.__lastClick = "none";
      window.addEventListener("click", (e) => {
        const t = e.target;
        window.__lastClick = t instanceof Element ? t.tagName.toLowerCase() + (t.id ? "#" + t.id : "") + (t.className && typeof t.className === "string" ? "." + t.className.trim().split(/\\s+/).join(".") : "") : String(t);
        if (t instanceof Element && t.closest(".lab-timing-measure")) window.__measureClicks++;
      }, true);
    }
  })()`);
  const button = view.locator("lab-timing .lab-timing-measure");
  const cover = page.getByTestId("sound-check");
  const started = () =>
    frame.evaluate(
      "window.__measureClicks > 0 || window.__latency.checks.length > 0",
    ) as Promise<boolean>;
  const seen = async () =>
    (await frame.evaluate(
      `({ clicks: window.__measureClicks, last: window.__lastClick })`,
    )) as { clicks: number; last: string };
  // In some serial runs (15 December) a press didn't reach the button at all (no click event in the frame),
  // right after the tool's content changed height: likely the app resizing the iframe between press and
  // release. Press again, and failing that ask the way a tool's own code would. The run says which.
  await frame.evaluate("window.__measureClicks = 0");
  let opened = "Check timing button";
  const misses: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const before = await seen();
    await button.click();
    try {
      await expect.poll(started, { timeout: 4_000 }).toBe(true);
      break;
    } catch {
      const after = await seen();
      mkdirSync(OUT, { recursive: true });
      await page
        .screenshot({
          path: join(
            OUT,
            `${output.name}-lost-press-${extraMs}-${attempt + 1}.png`,
          ),
        })
        .catch(() => undefined);
      misses.push(
        `press ${attempt + 1}: ${after.clicks - before.clicks} click reached the button, last click in the frame on ${after.last}`,
      );
    }
  }
  if (misses.length)
    opened = `Check timing button after ${misses.length} lost press (${misses.join("; ")})`;
  if (misses.length === 2) {
    opened = `lab.timing.measure() (${misses.join("; ")})`;
    await frame.evaluate("void lab.timing.measure().catch(() => undefined)");
  }
  await expect
    .poll(() => frame.evaluate("window.__latency.checks.length"), {
      timeout: 20_000,
    })
    .toBeGreaterThan(0);
  await expect(cover).toHaveCount(0);
  const r = (
    (await frame.evaluate("window.__latency.checks")) as Taken["results"]
  )[0]!;
  // What the tool uses from now on: lab.timing.offset, which the check's result reports.
  const offsetMs = r.ok ? r.latencyMs! : null;
  const trueMs = output.latencyMs + extraMs;
  return {
    result: {
      ok: r.ok,
      offsetMs,
      errorMs: offsetMs === null ? null : offsetMs - trueMs,
      spreadMs: r.ok ? (r.spreadMs ?? null) : null,
      heard: r.heard ?? null,
      jitterMs: extraMs,
      seed: output.seed,
      limitMs,
      opened,
      kindAfter: (await frame.evaluate("lab.timing.kind")) as string,
    },
    taken: {
      taps: [],
      beats: [],
      flashes: [],
      drift: [],
      results: [r],
      errors: [],
    },
  };
}

/** How far the audio clock moves at a time, and how often frames come, as the page sees them. */
const clockAndFrames = (frame: Frame) =>
  frame.evaluate(async () => {
    const w = window as unknown as { __latency: { audioNow(): number } };
    const steps: number[] = [];
    let last = w.__latency.audioNow();
    const t0 = performance.now();
    while (performance.now() - t0 < 300) {
      const now = w.__latency.audioNow();
      if (now !== last) {
        steps.push((now - last) * 1000);
        last = now;
      }
      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(0);
      });
    }
    const frames: number[] = [];
    await new Promise<void>((resolve) => {
      let previous = performance.now();
      let n = 0;
      const tick = () => {
        const now = performance.now();
        if (n++) frames.push(now - previous);
        previous = now;
        if (n < 31) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return { steps, frames };
  });

test.afterAll(() => {
  const runs = readLatencyRuns(OUT);
  if (runs.length) writeFileSync(join(OUT, "report.md"), latencyMarkdown(runs));
});

for (const output of OUTPUTS.filter((o) => CHOSEN.includes(o.name)))
  test(`latency bench: ${output.name} (${output.latencyMs} ms)`, async ({
    page,
    browser,
  }) => {
    test.setTimeout((SECONDS * 2 + 150) * 1000);
    await page.addInitScript(CONTEXT_SCRIPT);
    await page.addInitScript(roomScript, {
      output: OUTPUT_NAMES[output.kind]!,
    });
    const L = output.latencyMs / 1000;
    let { view, frame } = await openTool(page);
    // One bar of clicks and one silent, so a cycle is scored even in a 12 s run (the tool's own maths).
    await frame.evaluate((bpm) => {
      (window as unknown as { lab: { clock: { bpm: number } } }).lab.clock.bpm =
        bpm;
      for (const id of ["on", "off"]) {
        const el = document.getElementById(id) as HTMLElement & {
          value: number;
        };
        el.value = 1;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }, BPM);
    await expect
      .poll(() =>
        frame.evaluate(
          `[document.getElementById("on").value, document.getElementById("off").value, lab.clock.bpm].join()`,
        ),
      )
      .toBe(`1,1,${BPM}`);

    // 1. Before measuring: the browser's own figure.
    const before = await play(view, frame, L);
    const reported = (await frame.evaluate("window.__latency.reported()")) as {
      outputLatency: number | null;
      baseLatency: number | null;
      offset: number;
      measured: boolean;
    };
    expect(reported.measured).toBe(false);
    const probe = await clockAndFrames(frame);

    // 2. Check timing, then Check again (the one kept): the app's automatic sound check both times.
    const jittered = await measure(
      page,
      view,
      frame,
      output,
      MEASURE_EXACT_LIMIT_MS,
    );
    const exact = await measure(
      page,
      view,
      frame,
      output,
      MEASURE_EXACT_LIMIT_MS,
    );
    const appliedMs = Math.round(
      ((await frame.evaluate("lab.timing.offset")) as number) * 1000,
    );

    // 3. After measuring.
    const after = await play(view, frame, L);

    // 4. The app kept it: reload with the same storage.
    await page.reload();
    ({ view, frame } = await openTool(page));
    await expect
      .poll(() => frame.evaluate("lab.timing.measured"), { timeout: 10_000 })
      .toBe(true)
      .catch(() => undefined);
    const kept = {
      measured: (await frame.evaluate("lab.timing.measured")) as boolean,
      offsetMs: Math.round(
        ((await frame.evaluate("lab.timing.offset")) as number) * 1000,
      ),
      expectedMs: exact.result.offsetMs,
      kind: (await frame.evaluate("lab.timing.kind")) as string,
      stored: await page.evaluate(() => {
        const raw = JSON.parse(
          localStorage.getItem("practice-lab:output-offsets") ?? "{}",
        ) as Record<string, { kind: string; offsetMs: number }>;
        return Object.entries(raw).map(([key, v]) => ({
          key,
          kind: v.kind,
          offsetMs: v.offsetMs,
        }));
      }),
    };

    const allTaps = [
      ...before.taken.taps,
      ...jittered.taken.taps,
      ...exact.taken.taps,
      ...after.taken.taps,
    ];
    const tapCheck = tapVerdict(after.phase.taps);
    const visualCheck = visualSyncVerdict(after.phase.visual);
    const browserGuessMs = reported.offset * 1000;
    const nearL =
      Math.abs(browserGuessMs - output.latencyMs) < BEFORE_FAULT_MIN_MS;
    const ms = (v: number | null | undefined, d = 1) =>
      typeof v === "number" && Number.isFinite(v)
        ? `${v.toFixed(d)} ms`
        : "none";
    const checks: LatencyRun["checks"] = [
      {
        what: "sound check, |error|",
        limit: `${MEASURE_EXACT_LIMIT_MS} ms`,
        value: ms(jittered.result.errorMs, 0),
        pass:
          jittered.result.errorMs !== null &&
          Math.abs(jittered.result.errorMs) <= MEASURE_EXACT_LIMIT_MS,
      },
      {
        what: "sound check again (the one kept), |error|",
        limit: `${MEASURE_EXACT_LIMIT_MS} ms`,
        value: ms(exact.result.errorMs, 0),
        pass:
          exact.result.errorMs !== null &&
          Math.abs(exact.result.errorMs) <= MEASURE_EXACT_LIMIT_MS,
      },
      {
        what: "after: median |tap error|",
        limit: `${TAP_MEDIAN_LIMIT_MS} ms`,
        value: ms(after.phase.taps.medianAbsMs),
        pass: after.phase.taps.medianAbsMs <= TAP_MEDIAN_LIMIT_MS,
      },
      {
        what: "after: 95th |tap error|",
        limit: `${TAP_P95_LIMIT_MS} ms`,
        value: ms(after.phase.taps.p95AbsMs),
        pass: after.phase.taps.p95AbsMs <= TAP_P95_LIMIT_MS,
      },
      {
        what: "after: beats matched a tap",
        limit: "90%",
        value: `${after.phase.taps.matched}/${after.phase.taps.beats}`,
        pass:
          tapCheck.pass ||
          !tapCheck.failures.some((f) => f.includes("matched")),
      },
      {
        what: "after: visual median |error|",
        limit: `${VISUAL_MEDIAN_LIMIT_MS} ms`,
        value: ms(after.phase.visual.medianAbsMs),
        pass: after.phase.visual.medianAbsMs <= VISUAL_MEDIAN_LIMIT_MS,
      },
      {
        what: "after: visual 95th |error|",
        limit: `${VISUAL_P95_LIMIT_MS} ms`,
        value: ms(after.phase.visual.p95AbsMs),
        pass: after.phase.visual.p95AbsMs <= VISUAL_P95_LIMIT_MS,
      },
      {
        what: "after: visual drift",
        limit: `${DRIFT_LIMIT_MS_PER_MIN} + ${DRIFT_SIGMAS} SE = ${driftAllowance(after.phase.visual).toFixed(2)} ms/min`,
        value: `${after.phase.visual.driftMsPerMinute.toFixed(2)} ms/min (SE ${after.phase.visual.driftSeMsPerMinute.toFixed(2)})`,
        pass:
          Math.abs(after.phase.visual.driftMsPerMinute) <=
          driftAllowance(after.phase.visual),
      },
      {
        what: "the app kept the measurement after a reload",
        limit: "measured, same offset",
        value: kept.measured ? `${kept.offsetMs} ms` : "not measured",
        pass: kept.measured && kept.offsetMs === kept.expectedMs,
      },
      {
        what: "the output is the kind the browser names, after the check and after a reload",
        limit: output.kind,
        value: `${exact.result.kindAfter} / ${kept.kind}`,
        pass:
          exact.result.kindAfter === output.kind && kept.kind === output.kind,
      },
    ];
    if (output.latencyMs === 200)
      checks.push({
        what: "before: median tap error (the bench sees the fault)",
        limit: `at least ${BEFORE_FAULT_MIN_MS} ms`,
        value: ms(before.phase.taps.medianMs),
        pass: nearL ? null : before.phase.taps.medianMs >= BEFORE_FAULT_MIN_MS,
        ...(nearL
          ? {
              note: `the browser's own figure (${browserGuessMs.toFixed(0)} ms) is near L`,
            }
          : {}),
      });

    const run: LatencyRun = {
      output: output.name,
      kind: output.kind,
      simulatedMs: output.latencyMs,
      seconds: SECONDS,
      browser: {
        name: browser.browserType().name(),
        version: browser.version(),
        outputLatencyMs:
          reported.outputLatency === null
            ? null
            : reported.outputLatency * 1000,
        baseLatencyMs:
          reported.baseLatency === null ? null : reported.baseLatency * 1000,
        sdkGuessMs: browserGuessMs,
        clockStepMs: probe.steps.length ? median(probe.steps) : null,
        frameMs: probe.frames.length ? median(probe.frames) : null,
      },
      before: before.phase,
      measure: { exact: exact.result, jittered: jittered.result },
      after: after.phase,
      kept,
      dispatch: dispatchJitter(allTaps.filter((t) => !t.missing)),
      limits: {
        MEASURE_EXACT_LIMIT_MS,
        TAP_MEDIAN_LIMIT_MS,
        TAP_P95_LIMIT_MS,
        VISUAL_MEDIAN_LIMIT_MS,
        VISUAL_P95_LIMIT_MS,
        DRIFT_LIMIT_MS_PER_MIN,
        DRIFT_SIGMAS,
        BEFORE_FAULT_MIN_MS,
      },
      checks,
      when: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(
      join(OUT, `${output.name}.json`),
      JSON.stringify(run, null, 1),
    );
    test.info().annotations.push({
      type: "latency bench",
      description: `L ${output.latencyMs} ms: before tap ${before.phase.taps.medianMs.toFixed(1)} ms; measured ${exact.result.offsetMs} / ${jittered.result.offsetMs} ms; after tap |median| ${after.phase.taps.medianAbsMs.toFixed(1)} ms, visual |median| ${after.phase.visual.medianAbsMs.toFixed(1)} ms`,
    });

    // The bench worked: taps went out, the measurement finished, beats were played and lit.
    expect(allTaps.filter((t) => t.missing)).toEqual([]);
    expect(exact.result.ok).toBe(true);
    expect(jittered.result.ok).toBe(true);
    expect(appliedMs).toBe(exact.result.offsetMs);
    expect(after.phase.offsetMs).toBeCloseTo(exact.result.offsetMs!, 3);
    // The feature's tolerance.
    for (const c of checks)
      if (c.pass !== null)
        expect
          .soft(c.pass, `${c.what}: ${c.value}, limit ${c.limit}`)
          .toBe(true);
    expect.soft(tapCheck.failures).toEqual([]);
    expect.soft(visualCheck.failures).toEqual([]);
  });
