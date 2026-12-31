import { memo } from "react";
import { classes } from "../../app/interaction/classes";
import { type CallStats, type CallStatus } from "./useCall";
import styles from "../Live.module.css";

const c = classes(styles);

const STATUS_LABEL: Record<CallStatus, string> = {
  starting: "Starting camera and microphone…",
  waiting: "Waiting for the other person",
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  left: "The other person left. The call comes back when they return.",
  failed: "Couldn't connect. One of your networks may block direct calls.",
  ended: "Ended",
};

const QUALITY_LABEL = {
  good: "Good connection",
  fair: "Fair connection: some glitches",
  poor: "Poor connection: expect gaps",
} as const;

/**
 * Where the call stands, with the figures a musician can act on: the delay, glitches in the sound,
 * and the route. Memoized: the room page re-renders for every transcript phrase.
 */
export const StatusLine = memo(function StatusLine({
  status,
  stats,
  other,
  everConnected,
}: {
  status: CallStatus;
  stats: CallStats | null;
  other: string | null;
  everConnected: boolean;
}) {
  const quality = status === "connected" ? (stats?.quality ?? null) : null;
  const tone =
    status === "connected"
      ? quality === "poor"
        ? "bad"
        : quality === "fair"
          ? "warn"
          : "good"
      : status === "failed"
        ? "bad"
        : status === "reconnecting" ||
            status === "connecting" ||
            status === "left"
          ? "warn"
          : "";
  const route =
    stats?.route === "host"
      ? "same network"
      : stats?.route === "relay"
        ? "relayed"
        : stats?.route
          ? "direct"
          : null;
  let label = STATUS_LABEL[status];
  // The other person's name must not reach page help (help/private-areas.test.ts); page help reads a
  // status line whole, so the whole line is left out while it names them.
  const named = status === "left" && !!other;
  if (named) label = `${other} left. The call comes back when they return.`;
  if (status === "failed" && everConnected)
    label =
      "Lost the connection. Check your internet; if it keeps happening, one of your networks may block direct calls.";
  if (status === "connected" && quality && quality !== "good")
    label = QUALITY_LABEL[quality];
  const glitches =
    stats && ((stats.lossPct ?? 0) >= 1 || (stats.glitchPct ?? 0) >= 1)
      ? Math.max(stats.lossPct ?? 0, stats.glitchPct ?? 0)
      : null;
  return (
    <div
      className={c("status")}
      data-help-private={named || undefined}
      data-testid="live-status"
      data-quality={quality ?? undefined}
    >
      <span className={c(`dot ${tone}`)} aria-hidden="true" />
      <span>
        {/* Only this is read out: the figures beside it change every two seconds. */}
        <span role="status">{label}</span>
        {status === "connected" && stats && (
          <span className={c("muted")}>
            {stats.rttMs !== null && ` · ${stats.rttMs} ms round trip`}
            {stats.bufferMs !== null && ` · ${stats.bufferMs} ms buffer`}
            {stats.audioKbps !== null && ` · audio ${stats.audioKbps} kbps`}
            {glitches !== null && ` · ${glitches}% audio lost`}
            {stats.videoIn &&
              ` · video ${stats.videoIn.height}p${
                stats.videoIn.fps ? ` ${stats.videoIn.fps} fps` : ""
              }`}
            {route && ` · ${route}`}
          </span>
        )}
      </span>
    </div>
  );
});
