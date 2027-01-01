import {
  LINKED_PLAYLIST_MAX,
  RESOURCE_VIDEO_MAX,
  type VideoResources,
} from "../tools/youtube-library";
import { listOver } from "./list-over";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The videos and playlists an edit changed on a lesson or routine, laid over those it has now; only the ones changed. */
export function resourcesOver(
  current: VideoResources,
  opened: VideoResources,
  { videos, playlistIds }: VideoResources,
): VideoResources {
  return {
    // As they were when it began: the change's own list, which can be in another order.
    ...(videos && {
      videos: same(current.videos, opened.videos)
        ? videos
        : listOver(
            current.videos ?? [],
            opened.videos ?? [],
            videos,
            (video) => video.videoId,
          ).slice(0, RESOURCE_VIDEO_MAX),
    }),
    ...(playlistIds && {
      playlistIds: same(current.playlistIds, opened.playlistIds)
        ? playlistIds
        : listOver(
            current.playlistIds ?? [],
            opened.playlistIds ?? [],
            playlistIds,
          ).slice(0, LINKED_PLAYLIST_MAX),
    }),
  };
}
