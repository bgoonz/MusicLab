import type { VideoState } from "@practice-lab/protocol";

/** What a tool is told when the musician dismisses its video. Null when the player never said anything to correct. */
export const closedVideoState = (last: VideoState | null): VideoState | null =>
  last && { ...last, loaded: false, playing: false };
