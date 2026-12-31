import { memo, useEffect, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { Button } from "../../ui";
import type { CallStatus } from "./useCall";
import { resumeLiveAudio } from "../mic-and-camera/audio";
import { LevelMeter } from "../mic-and-camera/MicLevel";
import styles from "../Live.module.css";

const c = classes(styles);

/** Whether the other person sends a picture at all (one that is off, or black, counts). It can start mid-call. */
function usePicture(remote: MediaStream | null) {
  const [has, setHas] = useState(false);
  useEffect(() => {
    if (!remote) return;
    const look = () => setHas(remote.getVideoTracks().length > 0);
    look();
    remote.addEventListener("addtrack", look);
    remote.addEventListener("removetrack", look);
    return () => {
      remote.removeEventListener("addtrack", look);
      remote.removeEventListener("removetrack", look);
    };
  }, [remote]);
  return has;
}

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
  keys = false,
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
  /** Whether the M key works here (on the lesson's page, not in the small window). */
  keys?: boolean;
}) {
  const remoteRef = useRef<HTMLVideoElement>(null);
  /** Talking or playing while muted: say so, with the way out. */
  const [mutedSound, setMutedSound] = useState(false);
  const localRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const hasPicture = usePicture(remote);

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
      {remote && !hasPicture && status === "connected" && (
        <div className={c("stage-empty")} data-testid="live-no-picture">
          <span>
            <span data-help-private>{other ?? "The other person"}</span> has no
            camera on.
          </span>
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
      {/* With no picture, only the level is left: the one sign that they can hear you. */}
      <div
        className={c("self", !cameraOn && !sharing && "sound-only")}
        hidden={!local}
      >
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
            Unmute{keys && <span className={c("key-hint")}> (M)</span>}
          </Button>
        </div>
      )}
    </div>
  );
});
