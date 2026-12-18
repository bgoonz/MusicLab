import { useEffect, useState } from "react";
import {
  CALIBRATION_CLICKS,
  lastCalibrationDetails,
  type CalibrationDetails,
} from "./calibration";
import { describeAudioSession } from "../services/audio-session";
import type { SandboxController } from "./controller";
import { loadLatency, onLatencyChange } from "../services/latency";
import { currentOutput, onOutputChange } from "../services/output-device";
import { classes } from "../app/classes";
import { t } from "../i18n";
import { Text } from "../app/RichText";
import { Button } from "../ui";
import styles from "./MicTiming.module.css";

const c = classes(styles);
const LATER = "practice-lab:mic-timing-later";

/** Tools whose results depend on when a sound was heard (onsets, timing matches, calibration). */
export const judgesTiming = (html: string) =>
  /\b(onOnset|score\.match|mic\.calibrate|mic\.latency)\b/.test(html);

/**
 * Tools that judge taps against the click (lab.clock.inputTime, lab.timing, <lab-timing>): how late
 * the speakers or headphones play matters to them (OutputTiming.tsx), microphone or not.
 */
export const judgesTaps = (html: string) =>
  /\b(inputTime|lab-timing|lab\.timing)\b/.test(html);

/** Whether the sound is going to headphones, where the microphone can't hear the clicks. */
const onHeadphones = () => {
  const kind = currentOutput().kind;
  return kind === "wired" || kind === "bluetooth";
};

type State =
  | { kind: "idle" }
  | { kind: "measuring"; played: number }
  | { kind: "failed"; message: string; details?: string }
  | { kind: "done"; latencyMs: number };

const round = (value: unknown) =>
  typeof value === "number" ? Math.round(value * 1000) / 1000 : value;

/**
 * The details under a failed measurement, one fact per line, for a screenshot: the audio session
 * (this page's type, and in the iPhone app the AVAudioSession category, mode, options and route),
 * the audio context, the microphone's settings as the device applied them, and what was heard.
 */
export function calibrationDetailLines(
  details: CalibrationDetails | null,
  session: Record<string, unknown>,
): string[] {
  const lines = Object.entries(session).map(
    ([key, value]) =>
      `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`,
  );
  if (!details) return [...lines, "No measurement yet."];
  lines.push(
    `microphone: ${details.sharedMicrophone ? "the tool's" : "opened for this"}`,
    `context: ${details.contextState}, ${details.sampleRate} Hz, base ${round(details.baseLatency) ?? "?"} s, output ${round(details.outputLatency) ?? "?"} s`,
    `attacks: ${details.attacks} (loudest ${round(details.loudestAttack)})`,
  );
  if (details.heard !== undefined)
    lines.push(`heard: ${details.heard} of ${details.clicks}`);
  if (details.error) lines.push(`error: ${details.error}`);
  const track = details.track;
  if (track) {
    for (const key of [
      "echoCancellation",
      "noiseSuppression",
      "autoGainControl",
      "sampleRate",
      "channelCount",
      "latency",
    ])
      if (key in track)
        lines.push(`track ${key}: ${String(round(track[key]))}`);
  } else lines.push("track: none");
  return lines;
}

/**
 * Microphone timing, for tools that judge timing by ear. Every device takes a little time to hear a
 * sound; measuring it once (8 clicks, about 7 seconds) lets tools judge timing accurately. Nothing
 * shows until such a tool first opens the mic; then a one-time tip offers to calibrate. Once
 * measured it's one quiet line with Recalibrate, also only once the mic has opened. Tools that only listen for pitch never show it.
 * The result is kept for this device (every device and microphone has its own delay).
 */
export function MicTiming({
  controller,
  timing,
  listening,
}: {
  controller: () => SandboxController | null;
  timing: boolean;
  listening: boolean;
}) {
  const [latency, setLatency] = useState(loadLatency);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [later, setLater] = useState(() => localStorage.getItem(LATER) === "1");
  // The tip waits until the tool has actually started listening.
  const [heard, setHeard] = useState(false);
  useEffect(() => {
    if (listening) setHeard(true);
  }, [listening]);
  useEffect(() => onLatencyChange(setLatency), []);
  const [headphones, setHeadphones] = useState(onHeadphones);
  useEffect(() => onOutputChange(() => setHeadphones(onHeadphones())), []);
  useEffect(() => () => controller()?.stopCalibrating(), [controller]);

  async function measure() {
    const instance = controller();
    if (!instance) return;
    setState({ kind: "measuring", played: 0 });
    try {
      const result = await instance.calibrate((played) =>
        setState({ kind: "measuring", played }),
      );
      setState(
        result.ok
          ? { kind: "done", latencyMs: result.latencyMs }
          : {
              kind: "failed",
              message: t(
                "{message} (Heard {heard} of {clicks} clicks clearly.)",
                {
                  message: result.message,
                  heard: result.heard,
                  clicks: result.clicks,
                },
              ),
            },
      );
    } catch (error) {
      setState({ kind: "failed", message: (error as Error).message });
    }
  }

  /** What the audio session and the last measurement looked like (Bryan screenshots this). */
  async function showDetails(message: string) {
    const session = await describeAudioSession().catch(
      (error: Error) => ({ session: error.message }) as Record<string, unknown>,
    );
    setState({
      kind: "failed",
      message,
      details: calibrationDetailLines(lastCalibrationDetails(), session).join(
        "\n",
      ),
    });
  }

  function notNow() {
    localStorage.setItem(LATER, "1");
    setLater(true);
  }

  if (state.kind === "measuring") {
    return (
      <div
        className={c("mic-timing measuring")}
        role="status"
        data-testid="mic-timing"
      >
        <span>
          <Text>
            {headphones
              ? t(
                  "**Measuring microphone timing.** Speakers on, no headphones (the microphone has to hear the clicks), stay quiet: click {n} of {total}…",
                  {
                    n: Math.min(state.played + 1, CALIBRATION_CLICKS),
                    total: CALIBRATION_CLICKS,
                  },
                )
              : t(
                  "**Measuring microphone timing.** Speakers on, no headphones, stay quiet: click {n} of {total}…",
                  {
                    n: Math.min(state.played + 1, CALIBRATION_CLICKS),
                    total: CALIBRATION_CLICKS,
                  },
                )}
          </Text>
        </span>
        <Button size="sm" onClick={() => controller()?.stopCalibrating()}>
          {t("Stop")}
        </Button>
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div
        className={c("mic-timing prompt")}
        role="alert"
        data-testid="mic-timing"
      >
        <span>{state.message}</span>
        {state.details ? (
          <pre className={c("details")} data-testid="mic-timing-details">
            {state.details}
          </pre>
        ) : null}
        <span className={c("actions")}>
          <Button size="sm" variant="primary" onClick={() => void measure()}>
            {t("Try again")}
          </Button>
          {state.details ? null : (
            <Button
              size="sm"
              data-testid="mic-timing-show-details"
              onClick={() => void showDetails(state.message)}
            >
              {t("Details")}
            </Button>
          )}
          <Button size="sm" onClick={() => setState({ kind: "idle" })}>
            {t("Close")}
          </Button>
        </span>
      </div>
    );
  }
  // Nothing until the tool has opened the mic: a tool that can also take taps (Trade Fours, Gap Click
  // Ramp) shouldn't talk about the microphone while the player is tapping.
  if (!timing || !heard) return null;
  if (latency) {
    return (
      <div className={c("mic-timing quiet")} data-testid="mic-timing">
        <span>
          {state.kind === "done"
            ? t("Measured: {ms} ms on this device", { ms: latency.latencyMs })
            : t("Mic timing: {ms} ms on this device", {
                ms: latency.latencyMs,
              })}
        </span>
        <Button
          variant="link"
          data-testid="mic-recalibrate"
          onClick={() => void measure()}
        >
          {t("Recalibrate")}
        </Button>
      </div>
    );
  }
  if (later) return null;
  // With headphones on the microphone can't hear the clicks: point to the tool's own measurement.
  if (headphones)
    return (
      <div className={c("mic-timing prompt")} data-testid="mic-timing">
        <span>
          <Text>
            {t(
              "**Clicks feel late?** With headphones on, use Measure in the tool's Advanced settings. (Calibrating the microphone needs speakers.)",
            )}
          </Text>
        </span>
        <span className={c("actions")}>
          <Button size="sm" data-testid="mic-later" onClick={notNow}>
            {t("Not now")}
          </Button>
        </span>
      </div>
    );
  return (
    <div className={c("mic-timing prompt")} data-testid="mic-timing">
      <span>
        <Text>
          {t(
            "**Clicks feel late?** Calibrate in 10 seconds so this tool judges your timing accurately. Speakers on, somewhere quiet.",
          )}
        </Text>
      </span>
      <span className={c("actions")}>
        <Button
          size="sm"
          variant="primary"
          data-testid="mic-measure"
          onClick={() => void measure()}
        >
          {t("Calibrate")}
        </Button>
        <Button size="sm" data-testid="mic-later" onClick={notNow}>
          {t("Not now")}
        </Button>
      </span>
    </div>
  );
}
