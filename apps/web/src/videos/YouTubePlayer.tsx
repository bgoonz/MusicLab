import type { Video, VideoState } from "@practice-lab/protocol";
import { useEffect, useId, useMemo, useState } from "react";
import { useTheme } from "../app/settings/theme";
import { Modal } from "../app/interaction/dialogs/Modal";
import { VideoPanel } from "../sandbox/media/video/VideoPanel";
import {
  youtubeWatchUrl,
  type VideoReference,
} from "../services/tools/youtube-library";
import { cantPlay } from "./video-rules";
import styles from "./VideoResources.module.css";
import { t } from "../i18n";

export interface VideoQueue {
  videos: VideoReference[];
  index: number;
  title?: string;
}

const NO_COMMANDS = [] as const;
/** How long the player's "couldn't play this" can be read before Auto-advance goes on. */
const SKIP_AFTER_MS = 5_000;

/** Opening a saved video is the user's gesture to load the existing sandbox player. */
export function YouTubePlayer({
  queue,
  onClose,
}: {
  queue: VideoQueue;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const heading = useId();
  const [index, setIndex] = useState(queue.index);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [stuck, setStuck] = useState(false);
  const entry = queue.videos[index];
  const video = useMemo<Video>(
    () => ({ source: { provider: "youtube", id: entry?.videoId ?? "" } }),
    [entry?.videoId],
  );

  const skipping = autoAdvance && stuck && index + 1 < queue.videos.length;
  useEffect(() => {
    if (!skipping) return;
    const timer = setTimeout(() => {
      // The next one hasn't said anything yet.
      setStuck(false);
      setIndex(index + 1);
    }, SKIP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [skipping, index]);

  if (!entry) return null;
  function onState(state: VideoState) {
    setStuck(cantPlay(state));
    const ended =
      !state.playing &&
      state.loaded &&
      state.duration > 0 &&
      state.time >= state.duration - 0.5 &&
      state.passes > 0;
    if (
      autoAdvance &&
      ended &&
      !state.loop &&
      state.end === null &&
      index + 1 < queue.videos.length
    ) {
      setIndex((current) => (current === index ? current + 1 : current));
    }
  }

  return (
    <Modal
      aria-labelledby={heading}
      className={styles["practice-player"]}
      onClose={onClose}
    >
      {queue.title && (
        <p className="muted small" data-help-private>
          {queue.title} ·{" "}
          {t("{index} of {total}", {
            index: index + 1,
            total: queue.videos.length,
          })}
        </p>
      )}
      <h2 id={heading} data-help-private>
        {entry.title}
      </h2>
      <VideoPanel
        key={entry.videoId}
        video={video}
        theme={theme}
        commands={NO_COMMANDS}
        onState={onState}
        onClose={onClose}
        loadImmediately
      />
      {/* Always there, so the buttons under it don't move when it speaks. */}
      {queue.videos.length > 1 && (
        <p role="status" className={`muted small ${styles.skipping}`}>
          {skipping ? t("Going to the next video…") : "\u00a0"}
        </p>
      )}
      <div className="row wrap spread">
        {queue.videos.length > 1 && (
          <div className="row wrap">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              {t("Previous video")}
            </button>
            <button
              type="button"
              disabled={index === queue.videos.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              {t("Next video")}
            </button>
            <label>
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(event) => setAutoAdvance(event.target.checked)}
              />{" "}
              {t("Auto-advance")}
            </label>
          </div>
        )}
        <a
          href={youtubeWatchUrl(entry.videoId)}
          target="_blank"
          rel="noreferrer"
        >
          {t("Watch on YouTube")}
        </a>
      </div>
    </Modal>
  );
}
