import { useEffect, useState } from "react";
import { CALIBRATION_CLICKS } from "./calibration";
import type { SandboxController } from "./controller";
import { loadLatency, onLatencyChange } from "../services/latency";
import { classes } from "../app/classes";
import { Button } from "../ui";
import styles from "./MicTiming.module.css";

const c = classes(styles);
const LATER = "practice-lab:mic-timing-later";

/** Tools whose results depend on when a sound was heard (onsets, timing matches, calibration). */
export const judgesTiming = (html: string) =>
  /\b(onOnset|score\.match|mic\.calibrate|mic\.latency)\b/.test(html);

type State =
  | { kind: "idle" }
  | { kind: "measuring"; played: number }
  | { kind: "failed"; message: string }
  | { kind: "done"; latencyMs: number };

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
              message: `${result.message} (Heard ${result.heard} of ${result.clicks} clicks clearly.)`,
            },
      );
    } catch (error) {
      setState({ kind: "failed", message: (error as Error).message });
    }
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
          <strong>Measuring microphone timing.</strong> Speakers on, no
          headphones, stay quiet: click{" "}
          {Math.min(state.played + 1, CALIBRATION_CLICKS)} of{" "}
          {CALIBRATION_CLICKS}…
        </span>
        <Button size="sm" onClick={() => controller()?.stopCalibrating()}>
          Stop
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
        <span className={c("actions")}>
          <Button size="sm" variant="primary" onClick={() => void measure()}>
            Try again
          </Button>
          <Button size="sm" onClick={() => setState({ kind: "idle" })}>
            Close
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
          {state.kind === "done" ? "Measured: " : "Mic timing: "}
          {latency.latencyMs} ms on this device
        </span>
        <Button
          variant="link"
          data-testid="mic-recalibrate"
          onClick={() => void measure()}
        >
          Recalibrate
        </Button>
      </div>
    );
  }
  if (later) return null;
  return (
    <div className={c("mic-timing prompt")} data-testid="mic-timing">
      <span>
        <strong>Clicks feel late?</strong> Calibrate in 10 seconds so this tool
        judges your timing accurately. Speakers on, somewhere quiet.
      </span>
      <span className={c("actions")}>
        <Button
          size="sm"
          variant="primary"
          data-testid="mic-measure"
          onClick={() => void measure()}
        >
          Calibrate
        </Button>
        <Button size="sm" data-testid="mic-later" onClick={notNow}>
          Not now
        </Button>
      </span>
    </div>
  );
}
