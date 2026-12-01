import { useEffect, useRef, useState } from "react";
import { CALIBRATION_CLICKS, measureLatency } from "../sandbox/calibration";
import { clearLatency, loadLatency, onLatencyChange, saveLatency, type DeviceLatency } from "../services/latency";
import { classes } from "./classes";
import styles from "./LatencySettings.module.css";

const c = classes(styles);

type State =
  | { kind: "idle" }
  | { kind: "measuring"; played: number }
  | { kind: "done"; message: string }
  | { kind: "failed"; message: string };

function describe(latency: DeviceLatency | null) {
  if (!latency) return "Not measured on this device yet, so nothing is corrected.";
  const when = new Date(latency.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  return latency.source === "measured"
    ? `${latency.latencyMs} ms, measured ${when}${latency.spreadMs !== undefined ? ` (clicks agreed within ${latency.spreadMs} ms)` : ""}.`
    : `${latency.latencyMs} ms, set by hand ${when}.`;
}

/**
 * Microphone timing for this device: measure the delay between a sound and the microphone hearing
 * it by playing clicks, or adjust it by hand. Tools that listen correct their timing with it.
 */
export function LatencySettings() {
  const [latency, setLatency] = useState(loadLatency);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [draft, setDraft] = useState(String(latency?.latencyMs ?? 0));
  const stop = useRef<AbortController | null>(null);

  useEffect(() => onLatencyChange((next) => {
    setLatency(next);
    setDraft(String(next?.latencyMs ?? 0));
  }), []);
  useEffect(() => () => stop.current?.abort(), []);

  async function measure() {
    stop.current = new AbortController();
    setState({ kind: "measuring", played: 0 });
    try {
      const result = await measureLatency({ signal: stop.current.signal, onProgress: (played) => setState({ kind: "measuring", played }) });
      setState(result.ok
        ? { kind: "done", message: `Measured ${result.latencyMs} ms from ${result.heard} of ${result.clicks} clicks. Tools that listen now correct for it.` }
        : { kind: "failed", message: `${result.message} (Heard ${result.heard} of ${result.clicks} clicks clearly.)` });
    } catch (error) {
      setState({ kind: "failed", message: (error as Error).message });
    } finally {
      stop.current = null;
    }
  }

  function setManual(ms: number) {
    if (!Number.isFinite(ms)) return;
    saveLatency({ latencyMs: ms, source: "manual" });
    setState({ kind: "idle" });
  }

  const measuring = state.kind === "measuring";
  return (
    <div className={c("latency")} data-testid="latency-settings">
      <h3>Microphone timing</h3>
      <p className={c("muted small")}>
        Tools that listen to you clap or play compare your timing with the beat. Every device takes a little time to
        hear a sound, so measure it once here: it plays {CALIBRATION_CLICKS} clicks and listens for them (about 7 seconds).
      </p>
      <ul className={c("muted small latency-tips")}>
        <li>Use your speakers, turned up. Headphones won't work: the microphone has to hear the clicks.</li>
        <li>Somewhere quiet, with nothing else playing.</li>
        <li>Measure again if you change speakers, microphone or audio interface.</li>
      </ul>
      <p data-testid="latency-current"><strong>This device:</strong> {describe(latency)}</p>
      <p className={c("muted small")} data-testid="latency-device-note">
        Saved in this browser on this device only. It doesn't sync to your account, because every device (and every
        speaker, microphone or interface you plug in) has its own delay.
      </p>
      <div className={c("row latency-actions")}>
        {measuring ? (
          <button type="button" onClick={() => stop.current?.abort()} data-testid="latency-stop">Stop</button>
        ) : (
          <button type="button" className={c("primary")} onClick={() => void measure()} data-testid="latency-measure">
            {latency?.source === "measured" ? "Measure again" : "Measure"}
          </button>
        )}
        <label className={c("latency-manual")}>
          <span>Adjust by hand</span>
          <input type="number" min={-500} max={500} step={1} value={draft} aria-label="Microphone latency in ms" data-testid="latency-input"
            disabled={measuring}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => draft.trim() !== "" && Number(draft) !== (latency?.latencyMs ?? 0) && setManual(Number(draft))}
            onKeyDown={(event) => { if (event.key === "Enter") (event.target as HTMLInputElement).blur(); }} />
          <span className={c("muted small")}>ms</span>
        </label>
        {latency && !measuring && (
          <button
            type="button"
            data-testid="latency-reset"
            onClick={() => { clearLatency(); setState({ kind: "done", message: "Reset. Tools that listen no longer correct this device's timing." }); }}
          >
            Reset (no correction)
          </button>
        )}
      </div>
      <p className={c("muted small")}>If clapping right on the click shows as late in a tool, raise this; if it shows as early, lower it.</p>
      {state.kind !== "idle" && (
        <p className={c(`latency-status ${state.kind}`)} role={state.kind === "failed" ? "alert" : "status"} data-testid="latency-status">
          {state.kind === "measuring" ? `Listening… click ${state.played} of ${CALIBRATION_CLICKS}` : state.message}
        </p>
      )}
    </div>
  );
}
