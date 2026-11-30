import type { YouTubeVideo } from "@practice-lab/protocol";
import { useState, type CSSProperties } from "react";
import { SANDBOX_ORIGIN } from "../config";
import styles from "./ToolFrame.module.css";

function playerUrl(video: YouTubeVideo, theme: "light" | "dark") {
  const url = new URL("/youtube.html", SANDBOX_ORIGIN);
  // The fragment carries the options locally without putting them in the HTTP request.
  const params = new URLSearchParams({ videoId: video.videoId, theme });
  if (video.start !== undefined) params.set("start", String(video.start));
  if (video.end !== undefined) params.set("end", String(video.end));
  if (video.loop !== undefined) params.set("loop", String(video.loop));
  if (video.rate !== undefined) params.set("rate", String(video.rate));
  url.hash = params.toString();
  return url.href;
}

export function YouTubePanel({ video, theme, onClose }: { video: YouTubeVideo; theme: "light" | "dark"; onClose: () => void }) {
  const [player, setPlayer] = useState<string | null>(null);
  const [size, setSize] = useState(50);
  const dimensions = {
    "--youtube-width": `${35 + 0.3 * size}%`,
    "--youtube-height": `${320 + 1.6 * size}px`,
  } as CSSProperties;
  return (
    <section className={styles["youtube-panel"]} style={player ? dimensions : undefined} aria-label="YouTube practice video">
      <div className={styles["youtube-actions"]}>
        {!player && (
          <>
            <span>Loading this player connects to YouTube.</span>
            <button type="button" onClick={() => setPlayer(playerUrl(video, theme))}>Load YouTube video</button>
          </>
        )}
        {player && (
          <label className={styles["youtube-size"]}>
            Player size
            <input type="range" min={0} max={100} step={1} value={size}
              onChange={(event) => setSize(event.currentTarget.valueAsNumber)} />
          </label>
        )}
        <button type="button" onClick={onClose}>Dismiss video</button>
      </div>
      {player && (
        <iframe
          className={styles["youtube-player"]}
          src={player}
          title="YouTube practice video"
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="strict-origin"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      )}
    </section>
  );
}
