import {
  YouTubeVideoSchema,
  youtubeVideoId,
  type RequestMethod,
  type YouTubeVideo,
} from "@practice-lab/protocol";

export type YouTubeOptions = Omit<YouTubeVideo, "videoId">;

export function createYouTube(
  allowed: boolean,
  request: (method: RequestMethod, params?: unknown) => Promise<unknown>,
) {
  function checkPermission() {
    if (!allowed)
      throw new Error(
        'This tool needs "youtube" in its manifest permissions to use lab.youtube.',
      );
  }

  return Object.freeze({
    videoId: youtubeVideoId,

    /** Offer a video in the app. The musician chooses whether to load the player. */
    async show(source: string, options: YouTubeOptions = {}): Promise<void> {
      checkPermission();
      const videoId = youtubeVideoId(source);
      if (!videoId)
        throw new TypeError(
          "Enter a YouTube video link or an 11-character video ID.",
        );
      const video = YouTubeVideoSchema.safeParse({ ...options, videoId });
      if (!video.success) {
        throw new RangeError(
          "Use seconds between 0 and 86400, with end after start, and a positive playback rate at most 16.",
        );
      }
      await request("youtube.player", { action: "show", video: video.data });
    },

    /** Remove the current offer or player. */
    async hide(): Promise<void> {
      checkPermission();
      await request("youtube.player", { action: "hide" });
    },
  });
}
