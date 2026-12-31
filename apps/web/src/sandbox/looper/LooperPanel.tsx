import { useEffect, useState } from "react";
import type { LooperState } from "@practice-lab/protocol";
import { currentOutputRoute, type OutputRoute } from "../../services/sound/output-route";
import { classes } from "../../app/interaction/classes";
import { formatTime } from "../../services/recordings/takes";
import { t, tn } from "../../i18n";
import { Button } from "../../ui";
import { HEADPHONES_TIP } from "./looper-tip";
import { StatusPill, StatusPillButton, StatusPillLabel } from "../tool-view/StatusPill";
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
        <StatusPillLabel>{t("Looper checking the input")}</StatusPillLabel>
        <StatusPillButton onClick={onStopCheck}>{t("Stop")}</StatusPillButton>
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
      ? t("Looper records in a moment")
      : state.status === "recording"
        ? t("Looper recording")
        : t("Looper overdubbing layer {layer}", {
            layer: state.layers.length + 1,
          });
  return (
    <StatusPill place="looper" testId="looper-recording">
      <StatusPillLabel>{label}</StatusPillLabel>
      <StatusPillButton onClick={onStop}>{t("Stop")}</StatusPillButton>
    </StatusPill>
  );
}

/** The loop's status word as shown; the status itself is the protocol's. */
function statusLabel(status: LooperState["status"]): string {
  switch (status) {
    case "empty":
      return t("empty");
    case "waiting":
      return t("waiting");
    case "recording":
      return t("recording");
    case "overdubbing":
      return t("overdubbing");
    case "playing":
      return t("playing");
    case "stopped":
      return t("stopped");
    default:
      return status;
  }
}

const TIP_KEY = "practice-lab:looper-headphones-tip";

function tipDismissed(): boolean {
  try {
    return globalThis.localStorage?.getItem(TIP_KEY) === "dismissed";
  } catch {
    return false;
  }
}

/**
 * The route, looked up again whenever the loop's status or layer count changes (a recording starts,
 * headphones may have gone in since) or the app's looper sees another. `lookup` is for tests.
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
  }, [state.status, state.route, layers, lookup]);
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
  /** Where the sound comes out (services/sound/output-route.ts); a stand-in for tests. */
  outputRoute?: () => Promise<OutputRoute>;
}) {
  const route = useOutputRoute(state, outputRoute);
  const [dismissed, setDismissed] = useState(tipDismissed);
  if (!state.layers.length && state.status === "empty") return null;
  // Once there's a layer to overdub on, and only on the speaker: the tip goes at the end of the strip,
  // so nothing in the tool or the strip moves when it comes or goes.
  // Not when the musician says (in the tool's settings) they're wearing headphones, or the tool says it itself.
  const tip =
    route === "speaker" &&
    state.headphones !== true &&
    !state.headphonesShown &&
    !dismissed &&
    state.layers.length > 0;
  const layers = state.layers.length;
  return (
    <div className={c("looper-strip")} data-testid="looper-panel">
      <strong>{t("Loop")}</strong>
      <span className={c("muted")}>
        {layers
          ? `${formatTime(state.length)} · ${tn(layers, "{count} layer", "{count} layers", { count: layers })}${state.speed !== 1 ? ` · ${t("half speed")}` : ""}${state.reverse ? ` · ${t("reversed")}` : ""} · ${statusLabel(state.status)}`
          : state.status === "waiting"
            ? t("first layer in a moment")
            : t("recording the first layer")}
      </span>
      <span className={c("actions")}>
        {state.status !== "stopped" && (
          <Button
            size="sm"
            onClick={(event) => {
              // It goes once the loop has stopped: the keyboard moves on to Clear.
              const next = event.currentTarget.nextElementSibling;
              if (event.detail === 0) (next as HTMLElement | null)?.focus();
              onStop();
            }}
          >
            {t("Stop loop")}
          </Button>
        )}
        <Button size="sm" onClick={onClear}>
          {t("Clear loop")}
        </Button>
      </span>
      {tip && (
        <p className={c("tip")} data-testid="looper-headphones-tip">
          {t(HEADPHONES_TIP)}{" "}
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
            {t("Got it")}
          </Button>
        </p>
      )}
    </div>
  );
}
