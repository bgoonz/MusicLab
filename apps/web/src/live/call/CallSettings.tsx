import { useState } from "react";
import { classes } from "../../app/interaction/classes";
import { SMOOTH_BUFFER_MS, useCall } from "./useCall";
import { DevicePicker } from "../mic-and-camera/MicLevel";
import styles from "../Live.module.css";

const c = classes(styles);

/** An iPhone or iPad keeps a video's volume at full (the side buttons set it), so a slider there does nothing. */
export function canSetVolume(video: Pick<HTMLVideoElement, "volume">) {
  video.volume = 0.5;
  return video.volume === 0.5;
}

/** Microphone and camera pickers (an audio interface is often not the default), detail mode and their volume. */
export function CallSettings({
  call,
  volume,
  setVolume,
}: {
  call: ReturnType<typeof useCall>;
  volume: number;
  setVolume: (v: number) => void;
}) {
  const [volumeWorks] = useState(() =>
    canSetVolume(document.createElement("video")),
  );
  return (
    <details className={c("call-settings")} data-testid="live-settings">
      <summary>Microphone, camera and sound</summary>
      <div className={c("settings-grid")}>
        <DevicePicker
          label="Microphone"
          kind="audio"
          devices={call.devices}
          value={call.audioInput}
          onChange={call.setAudioInput}
        />
        <DevicePicker
          label="Camera"
          kind="video"
          devices={call.devices}
          value={call.videoInput}
          onChange={call.setVideoInput}
        />
        {volumeWorks && (
          <label className={c("small")}>
            Their volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
            />
          </label>
        )}
        {call.canSmooth && (
          <label className={c("small row")}>
            <input
              type="checkbox"
              checked={call.smooth}
              data-testid="live-smooth"
              onChange={(event) => call.setSmooth(event.target.checked)}
            />
            Smoother sound: hold their sound back a little (about{" "}
            {SMOOTH_BUFFER_MS} ms) to hide gaps on an uneven network
          </label>
        )}
        <label className={c("small row")}>
          <input
            type="checkbox"
            checked={call.detail}
            onChange={(event) => call.setDetail(event.target.checked)}
          />
          Show detail: keep the picture sharp (sheet music, fingering) and let
          the frame rate drop instead
        </label>
      </div>
    </details>
  );
}
