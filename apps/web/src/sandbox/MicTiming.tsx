import { useEffect, useState } from "react";
import { CALIBRATION_CLICKS } from "./calibration";
import type { SandboxController } from "./controller";
import { loadLatency, onLatencyChange } from "../services/latency";
import { classes } from "../app/classes";
import styles from "./MicTiming.module.css";

const c = classes(styles);
const LATER = "practice-lab:mic-timing-later";

type State =
  | { kind: "idle" }
  | { kind: "measuring"; played: number }
  | { kind: "failed"; message: string }
  | { kind: "done"; latencyMs: number };

/**
 * Microphone timing, above every tool that listens. Every device takes a little time to hear a
 * sound; measuring it once (8 clicks, about 7 seconds) lets tools judge timing accurately. Until
 * it's measured the bar explains and offers to measure; after that it's one line with Recalibrate.
 * The result is kept for this device (every device and microphone has its own delay).
 */
export function MicTiming({ controller }: { controller: () => SandboxController | null }) {
  const [latency, setLatency] = useState(loadLatency);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [later, setLater] = useState(() => sessionStorage.getItem(LATER) === "1");
  useEffect(() => onLatencyChange(setLatency), []);
  useEffect(() => () => controller()?.stopCalibrating(), [controller]);

  async function measure() {
    const instance = controller();
    if (!instance) return;
    setState({ kind: "measuring", played: 0 });
    try {
      const result = await instance.calibrate((played) => setState({ kind: "measuring", played }));
      setState(result.ok ? { kind: "done", latencyMs: result.latencyMs } : { kind: "failed", message: `${result.message} (Heard ${result.heard} of ${result.clicks} clicks clearly.)` });
    } catch (error) {
      setState({ kind: "failed", message: (error as Error).message });
    }
  }

  function notNow() {
    sessionStorage.setItem(LATER, "1");
    setLater(true);
  }

  if (state.kind === "measuring") {
    return (
      <div className={c("mic-timing measuring")} role="status" data-testid="mic-timing">
        <span><strong>Measuring microphone timing.</strong> Speakers on, no headphones, stay quiet: click {Math.min(state.played + 1, CALIBRATION_CLICKS)} of {CALIBRATION_CLICKS}…</span>
        <button type="button" className={c("small-button")} onClick={() => controller()?.stopCalibrating()}>Stop</button>
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div className={c("mic-timing prompt")} role="alert" data-testid="mic-timing">
        <span>{state.message}</span>
        <span className={c("actions")}>
          <button type="button" className={c("small-button primary")} onClick={() => void measure()}>Try again</button>
          <button type="button" className={c("small-button")} onClick={() => setState({ kind: "idle" })}>Close</button>
        </span>
      </div>
    );
  }
  if (latency) {
    return (
      <div className={c("mic-timing quiet")} data-testid="mic-timing">
        <span>
          {state.kind === "done" ? "Measured: " : "Mic timing: "}{latency.latencyMs} ms on this device
        </span>
        <button type="button" className={c("link")} data-testid="mic-recalibrate" onClick={() => void measure()}>Recalibrate</button>
      </div>
    );
  }
  if (later) {
    return (
      <div className={c("mic-timing quiet")} data-testid="mic-timing">
        <span>Mic timing not measured on this device</span>
        <button type="button" className={c("link")} data-testid="mic-measure" onClick={() => void measure()}>Measure</button>
      </div>
    );
  }
  return (
    <div className={c("mic-timing prompt")} data-testid="mic-timing">
      <span>
        <strong>This tool listens to your microphone.</strong> Measure your device's timing once (about 7 seconds) so
        your timing is judged accurately. Use speakers, not headphones, somewhere quiet.
      </span>
      <span className={c("actions")}>
        <button type="button" className={c("small-button primary")} data-testid="mic-measure" onClick={() => void measure()}>Measure timing</button>
        <button type="button" className={c("small-button")} data-testid="mic-later" onClick={notNow}>Not now</button>
      </span>
    </div>
  );
}
