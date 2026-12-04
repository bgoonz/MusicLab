import { youtubeVideoId } from "@practice-lab/protocol";
import type { OwnedRecord } from "./records";

export const VIDEO_TITLE_MAX = 120;
export const VIDEO_CATEGORY_MAX = 60;
export const LESSON_VIDEO_MAX = 50;

/** A lesson keeps its own link and title even if the library entry changes. */
export interface LessonVideo {
  videoId: string;
  title: string;
}

export interface SavedVideo extends OwnedRecord, LessonVideo {
  category: string;
}

export const savedVideoId = (videoId: string) => `youtube-${videoId}`;
export const youtubeWatchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

export function isLessonVideo(value: unknown): value is LessonVideo {
  if (!value || typeof value !== "object") return false;
  const { videoId, title } = value as Partial<LessonVideo>;
  return typeof videoId === "string" && youtubeVideoId(videoId) === videoId
    && typeof title === "string" && title.trim().length > 0 && title.length <= VIDEO_TITLE_MAX;
}

export function isSavedVideo(value: unknown): value is SavedVideo {
  if (!isLessonVideo(value)) return false;
  const { id, category, updatedAt, ownerId } = value as Partial<SavedVideo>;
  return id === savedVideoId(value.videoId) && typeof category === "string" && category.length <= VIDEO_CATEGORY_MAX
    && typeof ownerId === "string" && typeof updatedAt === "number" && Number.isSafeInteger(updatedAt);
}
