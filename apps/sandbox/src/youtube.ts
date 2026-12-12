import { createLoopPlayer, readVideo } from "./players/loop";

interface Player {
  cueVideoById(video: {
    videoId: string;
    startSeconds: number;
    endSeconds?: number;
  }): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getAvailablePlaybackRates(): number[];
  getPlaybackRate(): number;
  setPlaybackRate(rate: number): void;
}
interface PlayerEvent<T = undefined> {
  target: Player;
  data: T;
}
interface YouTubeApi {
  Player: new (
    iframe: HTMLIFrameElement,
    options: {
      events: {
        onReady(event: PlayerEvent): void;
        onStateChange(event: PlayerEvent<number>): void;
        onPlaybackRateChange(event: PlayerEvent<number>): void;
        onError(): void;
        onAutoplayBlocked(): void;
      };
    },
  ) => Player;
}
const apiWindow = window as Window & {
  YT?: YouTubeApi;
  onYouTubeIframeAPIReady?: () => void;
};

const video = readVideo("youtube");
if (!video || video.source.provider !== "youtube") {
  document.getElementById("status")!.textContent =
    "Couldn't load this YouTube video. Close the player and open it again.";
} else {
  const videoId = video.source.id;
  const loop = createLoopPlayer("youtube", video);
  const iframe = document.createElement("iframe");
  iframe.title = "YouTube video";
  iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  const embed = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
  embed.search = new URLSearchParams({
    enablejsapi: "1",
    origin: location.origin,
    playsinline: "1",
    rel: "0",
  }).toString();
  iframe.src = embed.href;
  document.getElementById("screen")!.append(iframe);
  const api = document.createElement("script");
  api.src = "https://www.youtube.com/iframe_api";
  const timer = window.setTimeout(
    () =>
      loop.status(
        "YouTube took too long to respond. Try reopening the player.",
        true,
      ),
    12_000,
  );
  api.addEventListener("error", () => {
    clearTimeout(timer);
    loop.status("Couldn't connect to YouTube. Try reopening the player.", true);
  });
  apiWindow.onYouTubeIframeAPIReady = () => {
    if (!apiWindow.YT) return;
    new apiWindow.YT.Player(iframe, {
      events: {
        onReady({ target }) {
          clearTimeout(timer);
          loop.attach({
            play: () => target.playVideo(),
            pause: () => target.pauseVideo(),
            seek: (seconds) => target.seekTo(seconds, true),
            time: () => target.getCurrentTime(),
            duration: () => target.getDuration(),
            rates: () => target.getAvailablePlaybackRates(),
            rate: () => target.getPlaybackRate(),
            setRate: (rate) => target.setPlaybackRate(rate),
          });
          // Native cueing sets the starting point.
          target.cueVideoById({
            videoId,
            startSeconds: loop.active.start,
            endSeconds: loop.active.end,
          });
        },
        onStateChange({ data }) {
          if (data === 5) loop.syncRates();
          if (data === 0) loop.ended();
          else loop.playingChanged(data === 1);
        },
        onPlaybackRateChange({ data }) {
          loop.rateChanged(data);
        },
        onError() {
          clearTimeout(timer);
          loop.status(
            "YouTube couldn't play this video here. Check that the video allows embeds.",
            true,
          );
        },
        onAutoplayBlocked() {
          loop.status(
            "Press Play inside the YouTube player to start playback.",
          );
        },
      },
    });
  };
  document.head.append(api);
}
