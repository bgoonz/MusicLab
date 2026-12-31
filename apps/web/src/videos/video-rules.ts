import { readVideoLink, type VideoState } from "@practice-lab/protocol";
import { explainActionError } from "../app/load-state";
import type { SavedVideo } from "../services/tools/youtube-library";

/** The YouTube video a pasted link names, or null. A share sheet's words around the link are fine. */
export function pastedVideoId(text: string): string | null {
  const read = readVideoLink(text);
  return read.ok && read.source.provider === "youtube" ? read.source.id : null;
}

/**
 * A category as the library's other videos write it ("jazz" and "Jazz" are one category). The video
 * being edited doesn't count, or its own old capitals could never be changed.
 */
export function sharedCategory(
  items: readonly SavedVideo[],
  id: string,
  category: string,
): string {
  const same = items.find(
    (video) =>
      video.id !== id &&
      video.category.toLowerCase() === category.toLowerCase(),
  );
  return same?.category ?? category;
}

/**
 * What to show when a video or playlist couldn't be changed: a refusal the app words itself ("This video
 * is already here.") as it is, anything else as `failure` and why, never the browser's or Firebase's text.
 */
export function explainVideoError(failure: string, error: unknown): string {
  return error instanceof Error && error.name === "Error" && error.message
    ? error.message
    : explainActionError(failure, error);
}

/**
 * The site's player is here and says it can't play this video (deleted, private, no embedding). A player
 * that hasn't loaded is a connection problem, which the next video would have too.
 */
export const cantPlay = (state: VideoState) =>
  state.loaded && !state.playing && Boolean(state.error);
