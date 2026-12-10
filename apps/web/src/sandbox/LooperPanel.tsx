import type { LooperState } from "@practice-lab/protocol";
import { classes } from "../app/classes";
import { formatTime } from "../services/takes";
import { Button } from "../ui";
import { StatusPill, StatusPillButton, StatusPillLabel } from "./StatusPill";
import styles from "./LooperPanel.module.css";

const c = classes(styles);

/** Over the tool while the looper's microphone is open, with Stop; drawn by the app, so the tool can't hide it. */
export function LooperRecordingIndicator({
  state,
  onStop,
  onStopCheck,
}: {
  state: LooperState;
  onStop: () => void;
  onStopCheck?: () => void;
}) {
  if (
    state.monitoring &&
    state.status !== "waiting" &&
    state.status !== "recording" &&
    state.status !== "overdubbing"
  ) {
    // Checking the input: the microphone is open, though nothing is kept.
    return (
      <StatusPill place="looper" testId="looper-recording">
        <StatusPillLabel>Looper checking the input</StatusPillLabel>
        <StatusPillButton onClick={onStopCheck}>Stop</StatusPillButton>
      </StatusPill>
    );
  }
  if (
    state.status !== "waiting" &&
    state.status !== "recording" &&
    state.status !== "overdubbing"
  )
    return null;
  const label =
    state.status === "waiting"
      ? "Looper records in a moment"
      : state.status === "recording"
        ? "Looper recording"
        : `Looper overdubbing layer ${state.layers.length + 1}`;
  return (
    <StatusPill place="looper" testId="looper-recording">
      <StatusPillLabel>{label}</StatusPillLabel>
      <StatusPillButton onClick={onStop}>Stop</StatusPillButton>
    </StatusPill>
  );
}

/**
 * Under a tool with a loop: how long it is, how many layers, and buttons the musician can always
 * use, whatever the tool does: stop it and clear it.
 */
export function LooperPanel({
  state,
  onStop,
  onClear,
}: {
  state: LooperState;
  onStop: () => void;
  onClear: () => void;
}) {
  if (!state.layers.length && state.status === "empty") return null;
  const layers = state.layers.length;
  return (
    <div className={c("looper-strip")} data-testid="looper-panel">
      <strong>Loop</strong>
      <span className={c("muted")}>
        {layers
          ? `${formatTime(state.length)} · ${layers} ${layers === 1 ? "layer" : "layers"}${state.speed !== 1 ? " · half speed" : ""}${state.reverse ? " · reversed" : ""} · ${state.status}`
          : state.status === "waiting"
            ? "first layer in a moment"
            : "recording the first layer"}
      </span>
      <span className={c("actions")}>
        {state.status !== "stopped" && (
          <Button size="sm" onClick={onStop}>
            Stop loop
          </Button>
        )}
        <Button size="sm" onClick={onClear}>
          Clear loop
        </Button>
      </span>
    </div>
  );
}
