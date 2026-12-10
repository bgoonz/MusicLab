import { useEffect, useState } from "react";
import type { LooperState } from "@practice-lab/protocol";
import { currentOutputRoute, type OutputRoute } from "../services/output-route";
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

const TIP_KEY = "practice-lab:looper-headphones-tip";
export const HEADPHONES_TIP =
  "Use headphones for clean overdubs: the speaker's sound gets into the microphone.";

function tipDismissed(): boolean {
  try {
    return globalThis.localStorage?.getItem(TIP_KEY) === "dismissed";
  } catch {
    return false;
  }
}

/**
 * The route, looked up again whenever the loop's status or layer count changes (a recording starts,
 * headphones may have gone in since). `lookup` is for tests.
 */
function useOutputRoute(
  state: LooperState,
  lookup: () => Promise<OutputRoute>,
): OutputRoute {
  const [route, setRoute] = useState<OutputRoute>("unknown");
  const layers = state.layers.length;
  useEffect(() => {
    if (!layers) return;
    let live = true;
    void lookup().then((found) => {
      if (live) setRoute(found);
    });
    return () => {
      live = false;
    };
  }, [state.status, layers, lookup]);
  return route;
}

/**
 * Under a tool with a loop: how long it is, how many layers, and buttons the musician can always
 * use, whatever the tool does: stop it and clear it.
 */
export function LooperPanel({
  state,
  onStop,
  onClear,
  outputRoute = currentOutputRoute,
}: {
  state: LooperState;
  onStop: () => void;
  onClear: () => void;
  /** Where the sound comes out (services/output-route.ts); a stand-in for tests. */
  outputRoute?: () => Promise<OutputRoute>;
}) {
  const route = useOutputRoute(state, outputRoute);
  const [dismissed, setDismissed] = useState(tipDismissed);
  if (!state.layers.length && state.status === "empty") return null;
  // Once there's a layer to overdub on, and only on the speaker: the tip goes at the end of the strip,
  // so nothing in the tool or the strip moves when it comes or goes.
  // Not when the musician says (in the tool's settings) they're wearing headphones.
  const tip =
    route === "speaker" &&
    state.headphones !== true &&
    !dismissed &&
    state.layers.length > 0;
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
      {tip && (
        <p className={c("tip")} data-testid="looper-headphones-tip">
          {HEADPHONES_TIP}{" "}
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setDismissed(true);
              try {
                localStorage.setItem(TIP_KEY, "dismissed");
              } catch {
                /* shown again next visit */
              }
            }}
          >
            Got it
          </Button>
        </p>
      )}
    </div>
  );
}
