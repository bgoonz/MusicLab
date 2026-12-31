import * as Tone from "tone";
import type { InputEvent } from "@practice-lab/protocol";
import {
  analyzeTapCalibration,
  clampOutputOffsetMs,
  OUTPUT_KINDS,
  outputDelay,
  STRICTNESS_LEVELS,
  strictnessScale,
  tapSchedule,
  TAP_CLICKS,
  TAP_INTERVAL,
  TAP_LEAD_IN,
  type CalibrationResult,
  type OutputKind,
} from "../input/calibration";
import { browserOutputLatency, reportedOutputLatency } from "./clock";
import { clockShift } from "../input/output-time";
import { wallClockToAudioTime } from "../input/time";
import type { Sound } from "../sound/sound";

/**
 * Output timing: how long after the audio clock says "now" the listener really hears it, on the
 * output in use (speaker, wired or Bluetooth headphones). One number serves three things: beat
 * lights wait for it (clock.ts `ui`), taps are read back by it (clock.ts `inputTime`), and with
 * headphones microphone times get the part the browser didn't report (input/mic.ts).
 *
 * The app measures it by itself (its sound check: chirps found in what the microphone hears). Until then the
 * offset is a guess from what the browser reports (`outputLatency`, else `baseLatency`, else 0) and, in
 * the iPhone app, iOS's own figure for the route: on an iPhone the browser's can be out of date or next to
 * nothing, so on Bluetooth the later one counts (input/calibration.ts `outputDelay`).
 * Measuring replaces the guess. The app keeps one
 * measurement per output device and hands the right one to each tool; without an app that keeps it
 * (the 1.0 phone app, an exported tool) a measurement lasts until the tool is closed.
 */

/** The output in use, as far as the app can tell. */
export interface OutputInfo {
  kind: OutputKind;
  /** The measured offset kept for this output, in ms. Absent until measured. */
  offsetMs?: number;
  /** The phone's own figure for this route's delay in ms (the iPhone app). */
  guessMs?: number;
}

export interface TimingHost {
  /** The output in use and its stored measurement, from the app. */
  output?: OutputInfo | null;
  onInput(listener: (event: InputEvent) => void): void;
  /** Ask the app for its automatic sound check. Resolves with a CalibrationResult. */
  checkSound?(): Promise<unknown>;
  /** Hand the app a new measurement to keep for this output. Apps from before it drop it. */
  saveOutputOffset?(measurement: {
    offsetMs: number;
    spreadMs: number;
    taps: number;
    kind: OutputKind;
  }): void;
}

/** A tap measurement in progress. */
export interface TapMeasurement {
  /** Call on every tap (pointer down or key down), as a tool's own tap handler would. */
  tap(): void;
  /** Stop early: nothing is kept, and `done` rejects. */
  cancel(): void;
  /** Resolves when the clicks are over, with the result (already applied and sent to the app when ok). */
  done: Promise<CalibrationResult>;
  /** How many clicks play in all, and how many of the first are only to settle in. */
  clicks: number;
  leadIn: number;
}

export interface MeasureOptions {
  /** What the musician said they are listening on, when the app can't tell. */
  kind?: OutputKind;
  /** Called as each click sounds: its number from 1, and whether it counts. */
  onClick?(index: number, counts: boolean): void;
}

const isKind = (value: unknown): value is OutputKind =>
  OUTPUT_KINDS.includes(value as OutputKind);

function readOutput(value: unknown): OutputInfo {
  const raw = (value ?? {}) as Partial<OutputInfo>;
  const offset = clampOutputOffsetMs(raw.offsetMs);
  return {
    kind: isKind(raw.kind) ? raw.kind : "unknown",
    ...(offset === null ? {} : { offsetMs: offset }),
    ...(typeof raw.guessMs === "number" &&
    raw.guessMs >= 0 &&
    raw.guessMs <= 500
      ? { guessMs: raw.guessMs }
      : {}),
  };
}

export function createTiming(
  host: TimingHost,
  sound: Pick<Sound, "click" | "unlock" | "cancelScheduled">,
  /** Stops the tool's own clock before the clicks start. */
  stopClock: () => void = () => {},
) {
  let output = readOutput(host.output);
  const listeners = new Set<() => void>();
  // Apps from before the automatic sound check ask for a tap measurement here.
  const measureRequests = new Set<() => void>();
  let current: TapMeasurement | null = null;
  // What opens the measuring dialog (ui/timing-dialog.ts, wired where the lab-* elements are defined).
  let presenter: (() => Promise<CalibrationResult | null>) | null = null;

  /**
   * The unmeasured figure, from the browser's `outputLatency` and the phone's own figure for the route
   * (the iPhone app; see outputDelay), else the browser's `baseLatency` or 0.
   */
  const guess = () =>
    outputDelay({
      kind: output.kind,
      browser: browserOutputLatency(),
      phone: (output.guessMs ?? 0) / 1000,
    }) || (output.guessMs === undefined ? reportedOutputLatency() : 0);

  /**
   * The output delay microphone times already allow for (input/time.ts maps them through the browser's
   * output timestamp), read at most every two seconds so a microphone time doesn't jitter with it.
   */
  let accountedFor = { value: 0, at: -Infinity };
  const accounted = () => {
    const now = performance.now();
    if (now - accountedFor.at > 2000) {
      const context = Tone.getContext().rawContext as AudioContext;
      const heard = wallClockToAudioTime(performance.timeOrigin + now + clockShift());
      const value = context.currentTime - heard;
      accountedFor = {
        value: Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
        at: now,
      };
    }
    return accountedFor.value;
  };

  const changed = () => {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  };

  host.onInput((event) => {
    if (event.kind === "output") {
      output = readOutput(event.output);
      changed();
    } else if (event.kind === "timing-measure") {
      for (const request of [...measureRequests]) request();
    }
  });

  const timing = {
    /**
     * Seconds between the audio clock's time and the listener hearing it, on this output: the
     * measured value, or the browser's own figure until someone measures.
     */
    get offset() {
      return output.offsetMs === undefined ? guess() : output.offsetMs / 1000;
    },
    /** Whether `offset` was measured on this output (else it is the browser's guess). */
    get measured() {
      return output.offsetMs !== undefined;
    },
    /** What the sound is coming out of: "speaker", "wired", "bluetooth", or "unknown" when the app can't tell. */
    get kind(): OutputKind {
      return output.kind;
    },
    /**
     * With headphones, the part of the output delay the browser didn't report, in seconds: what
     * microphone times are still off by once the output is measured. 0 on a speaker, where the
     * microphone's own measurement (lab.mic.calibrate) already holds it, and 0 until measured.
     */
    get unreported() {
      if (output.offsetMs === undefined) return 0;
      if (output.kind !== "wired" && output.kind !== "bluetooth") return 0;
      return output.offsetMs / 1000 - accounted();
    },
    /** Whether a measurement is running. */
    get measuring() {
      return current !== null;
    },

    /**
     * Start a tap measurement: four clicks to settle in, then eight that count. Call `tap()` on
     * every tap. Used by <lab-timing> and its dialog; a tool with its own screen for this can call
     * it directly. Throws if one is already running or sound can't start.
     */
    async begin(options: MeasureOptions = {}): Promise<TapMeasurement> {
      if (current) throw new Error("Already measuring.");
      stopClock();
      await sound.unlock();
      if (current) throw new Error("Already measuring.");
      const context = Tone.getContext().rawContext as AudioContext;
      const { all, scored } = tapSchedule(context.currentTime + 0.5);
      const taps: number[] = [];
      const timers: ReturnType<typeof setTimeout>[] = [];
      let finish!: (result: CalibrationResult) => void;
      let fail!: (error: Error) => void;
      const done = new Promise<CalibrationResult>((resolve, reject) => {
        finish = resolve;
        fail = reject;
      });
      const end = () => {
        for (const timer of timers) clearTimeout(timer);
        if (current === measurement) current = null;
      };
      all.forEach((time, index) => {
        sound.click(time, { accent: index === TAP_LEAD_IN });
        timers.push(
          setTimeout(
            () => options.onClick?.(index + 1, index >= TAP_LEAD_IN),
            Math.max(0, (time - context.currentTime) * 1000),
          ),
        );
      });
      const last = all[all.length - 1]!;
      timers.push(
        setTimeout(
          () => {
            end();
            const result = analyzeTapCalibration(scored, taps);
            if (result.ok) {
              const kind = options.kind ?? output.kind;
              output = { ...output, kind, offsetMs: result.latencyMs };
              try {
                host.saveOutputOffset?.({
                  offsetMs: result.latencyMs,
                  spreadMs: result.spreadMs,
                  taps: result.heard,
                  kind,
                });
              } catch {
                /* keeping it is the app's part; the tool already uses it */
              }
              changed();
            }
            finish(result);
          },
          // Long enough for a tap that answers the last click over slow Bluetooth.
          Math.max(0, (last - context.currentTime + TAP_INTERVAL) * 1000),
        ),
      );
      const measurement: TapMeasurement = {
        tap() {
          if (current === measurement) taps.push(context.currentTime);
        },
        cancel() {
          if (current !== measurement) return;
          end();
          sound.cancelScheduled();
          fail(new Error("Measuring was stopped."));
        },
        done,
        clicks: TAP_LEAD_IN + TAP_CLICKS,
        leadIn: TAP_LEAD_IN,
      };
      // A cancelled measurement rejects; whoever didn't wait for it shouldn't see an unhandled error.
      done.catch(() => undefined);
      current = measurement;
      return measurement;
    },

    /**
     * Measure these speakers or headphones. The app does it by itself: it plays a few chirps and finds them
     * in what the microphone hears (a few seconds; headphones may have to be held to the microphone).
     * Resolves with the result (`latencyMs` is the new offset), or null when it was skipped or the
     * microphone is off. Only where there is no app to do it (an exported tool, the 1.0 phone app) does the
     * SDK's own dialog open and have the musician tap along. Call it from a press. <lab-timing> does.
     */
    async measure(): Promise<CalibrationResult | null> {
      stopClock();
      sound.cancelScheduled();
      if (host.checkSound) {
        try {
          const result = (await host.checkSound()) as CalibrationResult;
          return result.ok
            ? { ...result, latencyMs: Math.round(timing.offset * 1000) }
            : result;
        } catch (error) {
          // An app from before the automatic check, or none: tap along instead. Anything else (the
          // microphone was refused, the check was skipped) has been shown by the app already.
          if (!/manifest permissions|Open this tool in Practice Lab/.test(String(error)))
            return null;
        }
      }
      if (!presenter)
        throw new Error(
          "lab.timing.measure() needs the app or the SDK's components: call begin() for your own screen.",
        );
      return presenter();
    },

    /** Internal: what measure() opens without an app to do it. Returns a function that removes it. */
    setPresenter(present: () => Promise<CalibrationResult | null>) {
      presenter = present;
      return () => {
        if (presenter === present) presenter = null;
      };
    },

    /** Go back to the browser's own figure for this output (until the app sends a stored one again). */
    forget() {
      if (output.offsetMs === undefined) return;
      const { offsetMs: _dropped, ...rest } = output;
      output = rest;
      changed();
    },

    /** Called when the offset or the output changes. Returns an unsubscribe function. */
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Called when the app asks the tool to measure (its notice after the output changed). */
    onMeasureRequest(listener: () => void) {
      measureRequests.add(listener);
      return () => {
        measureRequests.delete(listener);
      };
    },

    /** "lenient", "moderate", "strict": how strictly to judge timing. */
    strictnessLevels: STRICTNESS_LEVELS,
    /**
     * What to multiply a timing window by for a strictness: 1.5 for "lenient", 1 for "moderate"
     * (the tool's own window), 0.6 for "strict".
     */
    scale: strictnessScale,
  };
  return timing;
}

export type Timing = ReturnType<typeof createTiming>;
