import { youtubeVideoId } from "@practice-lab/protocol";
import type { OwnedRecord } from "../records";

export const VIDEO_TITLE_MAX = 120;
export const VIDEO_CATEGORY_MAX = 60;
export const RESOURCE_VIDEO_MAX = 50;
export const PLAYLIST_VIDEO_MAX = 100;
export const LINKED_PLAYLIST_MAX = 25;

/** A saved link and title, independent of the original library entry. */
export interface VideoReference {
  videoId: string;
  title: string;
}

export interface SavedVideo extends OwnedRecord, VideoReference {
  category: string;
}

export interface VideoPlaylist extends OwnedRecord {
  title: string;
  videos: VideoReference[];
}

/** Lessons and routines keep individual links and point to live copies of personal playlists. */
export interface VideoResources {
  videos?: VideoReference[];
  playlistIds?: string[];
}

export const hasVideoResources = ({ videos, playlistIds }: VideoResources) =>
  Boolean(videos?.length || playlistIds?.length);

export const savedVideoId = (videoId: string) => `youtube-${videoId}`;
export const youtubeWatchUrl = (videoId: string) =>
  `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

/** A still from YouTube's public image host. No lookup; only a bare video id is accepted. */
export function youtubeThumbnailUrl(videoId: string): string | null {
  if (youtubeVideoId(videoId) !== videoId) return null;
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export const isPlaylistId = (value: unknown): value is string =>
  typeof value === "string" && /^playlist-[0-9a-f]{32}$/.test(value);

export function newVideoPlaylist(
  ownerId: string,
  title: string,
): VideoPlaylist {
  return {
    id: `playlist-${crypto.randomUUID().replaceAll("-", "")}`,
    ownerId,
    title,
    videos: [],
    updatedAt: Date.now(),
  };
}

export function isVideoReference(value: unknown): value is VideoReference {
  if (!value || typeof value !== "object") return false;
  const { videoId, title } = value as Partial<VideoReference>;
  return (
    typeof videoId === "string" &&
    youtubeVideoId(videoId) === videoId &&
    typeof title === "string" &&
    title.trim().length > 0 &&
    title.length <= VIDEO_TITLE_MAX
  );
}

export function isSavedVideo(value: unknown): value is SavedVideo {
  if (!isVideoReference(value)) return false;
  const { id, category, updatedAt, ownerId } = value as Partial<SavedVideo>;
  return (
    id === savedVideoId(value.videoId) &&
    typeof category === "string" &&
    category.length <= VIDEO_CATEGORY_MAX &&
    typeof ownerId === "string" &&
    typeof updatedAt === "number" &&
    Number.isSafeInteger(updatedAt)
  );
}

export function isVideoList(
  value: unknown,
  max: number,
): value is VideoReference[] {
  return (
    Array.isArray(value) &&
    value.length <= max &&
    value.every(isVideoReference) &&
    new Set(value.map(({ videoId }) => videoId)).size === value.length
  );
}

export function isVideoPlaylist(value: unknown): value is VideoPlaylist {
  if (!value || typeof value !== "object") return false;
  const { id, ownerId, updatedAt, title, videos } =
    value as Partial<VideoPlaylist>;
  return (
    isPlaylistId(id) &&
    typeof ownerId === "string" &&
    typeof updatedAt === "number" &&
    Number.isSafeInteger(updatedAt) &&
    typeof title === "string" &&
    title.trim().length > 0 &&
    title.length <= VIDEO_TITLE_MAX &&
    isVideoList(videos, PLAYLIST_VIDEO_MAX)
  );
}

export const toVideoReference = ({
  videoId,
  title,
}: VideoReference): VideoReference => ({ videoId, title });

export function appendVideo(
  videos: VideoReference[],
  video: VideoReference,
  limit: number,
): VideoReference[] {
  if (videos.some((item) => item.videoId === video.videoId))
    throw new Error("This video is already here.");
  if (videos.length >= limit)
    throw new Error(`This list can hold up to ${limit} videos.`);
  return [...videos, toVideoReference(video)];
}
