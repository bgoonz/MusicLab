import { useEffect, useRef, useState } from "react";
import { classes } from "../app/classes";
import { Button, Notice } from "../ui";
import type { LiveRoom, Role } from "../services/live";
import {
  audioConstraints,
  mediaProblem,
  videoConstraints,
  type Devices,
} from "./useCall";
import { DevicePicker, LevelMeter } from "./MicLevel";
import { liveAudio, resumeLiveAudio } from "./audio";
import styles from "./Live.module.css";

const c = classes(styles);

/**
 * A look in the mirror before the lesson: your picture, your microphone level, which microphone and
 * camera, music mode, and a test sound for the headphones. Problems (a blocked camera, the wrong
 * interface, speakers instead of headphones) get fixed here rather than live in front of the other
 * person. Joining hands the chosen devices to the call; the preview stops first.
 *
 * Shown when a page first opens an open lesson. A reload, "Rejoin" or "Use it here instead" skips it:
 * that person has already checked.
 */
export function PreCallCheck({
  room,
  role,
  music,
  setMusic,
  audioInput,
  videoInput,
  setAudioInput,
  setVideoInput,
  onJoin,
}: {
  room: LiveRoom;
  role: Role;
  music: boolean;
  setMusic: (on: boolean) => void;
  audioInput: string | null;
  videoInput: string | null;
  setAudioInput: (id: string | null) => void;
  setVideoInput: (id: string | null) => void;
  onJoin: () => void;
}) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [devices, setDevices] = useState<Devices>({ audio: [], video: [] });
  const video = useRef<HTMLVideoElement>(null);

  // The preview reopens when a device or music mode changes, as the call would.
  useEffect(() => {
    let live = true;
    let opened: MediaStream | null = null;
    setError("");
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setError("This browser can't use a camera or microphone here.");
      return;
    }
    media
      .getUserMedia({
        audio: audioConstraints(music, audioInput),
        video: videoConstraints(videoInput),
      })
      .catch(() =>
        media.getUserMedia({
          audio: audioConstraints(music),
          video: videoConstraints(),
        }),
      )
      .catch(() =>
        media.getUserMedia({ audio: audioConstraints(music), video: false }),
      )
      .then(async (next) => {
        if (!live) {
          for (const track of next.getTracks()) track.stop();
          return;
        }
        opened = next;
        setStream(next);
        const list = await media.enumerateDevices();
        if (live)
          setDevices({
            audio: list.filter((d) => d.kind === "audioinput" && d.label),
            video: list.filter((d) => d.kind === "videoinput" && d.label),
          });
      })
      .catch((e: unknown) => live && setError(mediaProblem(e)));
    return () => {
      live = false;
      for (const track of opened?.getTracks() ?? []) track.stop();
    };
  }, [music, audioInput, videoInput]);

  useEffect(() => {
    if (video.current && video.current.srcObject !== stream)
      video.current.srcObject = stream;
  }, [stream]);

  /** A short chord through the shared audio context: if it's heard in the room, use headphones. */
  function testSound() {
    const { context } = liveAudio();
    resumeLiveAudio();
    const at = context.currentTime + 0.05;
    for (const [i, hz] of [523.25, 659.25, 783.99].entries()) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, at + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.25, at + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.12 + 0.6);
      osc.connect(gain).connect(context.destination);
      osc.start(at + i * 0.12);
      osc.stop(at + i * 0.12 + 0.7);
    }
  }

  const otherHere =
    role === "host" ? Boolean(room.guestSession) : Boolean(room.hostSession);
  const other = role === "host" ? room.guestName : room.hostName;
  const hasVideo = Boolean(stream?.getVideoTracks().length);

  return (
    <section
      className={c("precall")}
      data-testid="live-precall"
      aria-labelledby="precall-heading"
    >
      <h2 id="precall-heading">Check your sound and picture</h2>
      <p className={c("muted small")} data-help-private>
        {otherHere && other
          ? `${other} is already here.`
          : role === "host"
            ? "Nobody else is here yet."
            : "The host hasn't opened the lesson yet; you can join and wait."}
      </p>
      <div className={c("precall-grid")}>
        <div className={c("stage precall-preview")}>
          <video ref={video} autoPlay playsInline muted />
          {!hasVideo && (
            <div className={c("stage-empty")}>
              {stream
                ? "No camera: the lesson works with sound only."
                : "Starting your camera…"}
            </div>
          )}
          <LevelMeter stream={stream} />
        </div>
        <div className={c("precall-controls")}>
          {error && (
            <Notice tone="bad" role="alert">
              {error}
            </Notice>
          )}
          <p className={c("small")}>
            Play or speak: the bar under your picture should move. Red means too
            loud; turn your interface's gain down.
          </p>
          <DevicePicker
            label="Microphone"
            kind="audio"
            devices={devices}
            value={audioInput}
            onChange={setAudioInput}
          />
          <DevicePicker
            label="Camera"
            kind="video"
            devices={devices}
            value={videoInput}
            onChange={setVideoInput}
          />
          <label className={c("small row")}>
            <input
              type="checkbox"
              checked={music}
              onChange={(event) => setMusic(event.target.checked)}
            />
            Music mode: full-range stereo without the speech filters (needs
            headphones)
          </label>
          <p className={c("row")}>
            <Button size="sm" onClick={testSound}>
              Play a test sound
            </Button>
            <span className={c("muted small")}>
              {music
                ? "Hear it in your headphones, not the room."
                : "Check you can hear it."}
            </span>
          </p>
          <Button
            variant="primary"
            data-testid="live-join"
            onClick={() => {
              // Hand the devices to the call; the preview lets go of them first (some interfaces allow one user).
              for (const track of stream?.getTracks() ?? []) track.stop();
              resumeLiveAudio();
              onJoin();
            }}
          >
            Join the lesson
          </Button>
        </div>
      </div>
    </section>
  );
}
