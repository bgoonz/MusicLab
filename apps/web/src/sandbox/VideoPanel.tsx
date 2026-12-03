import { VIDEO_PROVIDER_NAMES, VideoPlayerStateSchema, type Video, type VideoControl, type VideoState } from "@practice-lab/protocol";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SANDBOX_ORIGIN } from "../config";
import styles from "./ToolFrame.module.css";

function playerUrl(video: Video, theme: "light" | "dark") {
  const url = new URL(`/${video.source.provider}.html`, SANDBOX_ORIGIN);
  // The fragment carries the video locally without putting it in the HTTP request.
  url.hash = new URLSearchParams({ video: JSON.stringify(video), theme }).toString();
  return url.href;
}

/**
 * A video a tool offered (lab.video or lab.youtube), shown by the site's own player in a page on
 * the sandbox origin. Nothing connects to the site until the musician chooses to load it. Commands
 * from the tool go to the player page; its state comes back through `onState`.
 */
export function VideoPanel({ video, theme, commands, onState, onClose }: {
  video: Video;
  theme: "light" | "dark";
  /** Commands from the tool, newest last; each is applied once. */
  commands: { id: number; command: VideoControl }[];
  onState: (state: VideoState) => void;
  onClose: () => void;
}) {
  const name = VIDEO_PROVIDER_NAMES[video.source.provider];
  const portrait = video.source.provider !== "youtube" && video.source.provider !== "facebook";
  const [player, setPlayer] = useState<string | null>(null);
  const [size, setSize] = useState(50);
  const frame = useRef<HTMLIFrameElement>(null);
  const applied = useRef(0);
  const latest = useRef(onState);
  latest.current = onState;

  // Before the musician loads it, the tool hears that it isn't loaded yet.
  useEffect(() => {
    latest.current({
      provider: video.source.provider, loaded: false, playing: false, time: 0, duration: 0, rate: 1,
      start: video.start ?? 0, end: video.end ?? null, loop: video.loop ?? false, gap: video.gap ?? 0, passes: 0,
    });
  }, [video]);

  useEffect(() => {
    if (!player) return;
    function listen(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== SANDBOX_ORIGIN) return;
      const parsed = VideoPlayerStateSchema.safeParse(event.data);
      if (parsed.success && parsed.data.state.provider === video.source.provider) latest.current(parsed.data.state);
    }
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [player, video.source.provider]);

  const send = (command: { action: "hello" } | VideoControl) =>
    frame.current?.contentWindow?.postMessage({ type: "lab-video-command", command }, SANDBOX_ORIGIN);

  // Commands from the tool; ones sent before the player loaded are dropped.
  useEffect(() => {
    for (const { id, command } of commands) {
      if (id <= applied.current) continue;
      applied.current = id;
      if (player) send(command);
    }
  }, [commands, player]);

  const dimensions = {
    "--youtube-width": `${35 + 0.3 * size}%`,
    "--youtube-height": `${(portrait ? 480 : 320) + 1.6 * size}px`,
  } as CSSProperties;
  return (
    <section className={styles["youtube-panel"]} style={player ? dimensions : undefined} aria-label={`${name} practice video`} data-testid="video-panel">
      <div className={styles["youtube-actions"]}>
        {!player && (
          <>
            <span>Loading this player connects to {name}.</span>
            <button type="button" onClick={() => setPlayer(playerUrl(video, theme))}>Load {name} video</button>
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
          ref={frame}
          className={styles["youtube-player"]}
          src={player}
          title={`${name} practice video`}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="strict-origin"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          onLoad={() => send({ action: "hello" })}
        />
      )}
    </section>
  );
}
