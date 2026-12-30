import { memo, useEffect, useRef, useState } from "react";
import { classes } from "../app/interaction/classes";
import { Button } from "../ui";
import type { CallStatus } from "./useCall";
import { resumeLiveAudio } from "./audio";
import { LevelMeter } from "./MicLevel";
import styles from "./Live.module.css";

const c = classes(styles);

/**
 * The call's picture: the other person large, you small in the corner with your microphone level, and
 * "you're muted" when you play or talk while muted. Used on the lesson's page and in the small window
 * that follows you around the site. The other person's sound plays through this video element.
 */
export const Stage = memo(function Stage({
  remote,
  local,
  cameraOn,
  status,
  other,
  sharing,
  volume,
  micOn,
  onUnmute,
}: {
  remote: MediaStream | null;
  local: MediaStream | null;
  cameraOn: boolean;
  status: CallStatus;
  other: string | null;
  sharing: boolean;
  volume: number;
  micOn: boolean;
  onUnmute: () => void;
}) {
  const remoteRef = useRef<HTMLVideoElement>(null);
  /** Talking or playing while muted: say so, with the way out. */
  const [mutedSound, setMutedSound] = useState(false);
  const localRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const video = remoteRef.current;
    if (!video || video.srcObject === remote) return;
    video.srcObject = remote;
    if (remote)
      video
        .play()
        .then(() => setBlocked(false))
        .catch(() => setBlocked(true));
  }, [remote]);

  useEffect(() => {
    if (remoteRef.current) remoteRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const video = localRef.current;
    if (video && video.srcObject !== local) video.srcObject = local;
  }, [local]);

  return (
    <div className={c("stage")}>
      <video ref={remoteRef} autoPlay playsInline data-testid="remote-video" />
      {!remote && (
        <div className={c("stage-empty")}>
          {status === "waiting" ? (
            <>
              Waiting for{" "}
              <span data-help-private>{other ?? "the other person"}</span> to
              join…
            </>
          ) : status === "left" ? (
            <>
              <span data-help-private>{other ?? "The other person"}</span> left.
              Waiting for them to come back…
            </>
          ) : status === "starting" ? (
            "Starting your camera…"
          ) : (
            "Connecting…"
          )}
        </div>
      )}
      {blocked && (
        <div className={c("play-blocked")}>
          <Button
            variant="primary"
            onClick={() => {
              resumeLiveAudio();
              void remoteRef.current
                ?.play()
                .then(() => setBlocked(false))
                .catch(() => {});
            }}
          >
            Click to hear{" "}
            <span data-help-private>{other ?? "the other person"}</span>
          </Button>
        </div>
      )}
      <div className={c("self")} hidden={!local || (!cameraOn && !sharing)}>
        {/* Your own picture is mirrored like a mirror; a shared screen isn't, so its text reads. */}
        <video
          ref={localRef}
          autoPlay
          playsInline
          muted
          className={c(sharing && "unmirrored")}
        />
        <LevelMeter
          stream={local}
          muted={!micOn}
          onMutedSound={setMutedSound}
        />
      </div>
      {mutedSound && !micOn && (
        <div
          className={c("muted-hint")}
          role="status"
          data-testid="live-muted-hint"
        >
          You're muted.{" "}
          <Button size="sm" onClick={onUnmute}>
            Unmute (M)
          </Button>
        </div>
      )}
    </div>
  );
});
