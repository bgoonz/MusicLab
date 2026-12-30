import { youtubeThumbnailUrl } from "../services/tools/youtube-library";
import styles from "./VideoThumbnail.module.css";

/** A YouTube still. Decorative: the video title next to it is the accessible name. */
export function VideoThumbnail({
  videoId,
  compact = false,
}: {
  videoId: string;
  compact?: boolean;
}) {
  const src = youtubeThumbnailUrl(videoId);
  if (!src) return null;
  const width = compact ? 96 : 120;
  const height = compact ? 54 : 68;
  return (
    <img
      className={compact ? styles.compact : styles.thumb}
      src={src}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      data-help-private
    />
  );
}
