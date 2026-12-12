import { facebookVideoHref } from "@practice-lab/protocol";
import { createLoopPlayer, readVideo } from "./players/loop";

/**
 * Facebook's embedded video player (developers.facebook.com/docs/plugins/embedded-video-player/api):
 * play, pause, seek and the current time through the Facebook SDK; it has no speed control.
 * Only public videos can be embedded.
 */
interface FacebookPlayer {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  getCurrentPosition(): number;
  getDuration(): number;
  subscribe(
    event: string,
    callback: () => void,
  ): { release(event?: string): void };
}
interface FacebookSdk {
  init(options: { xfbml: boolean; version: string }): void;
  Event: {
    subscribe(
      event: "xfbml.ready",
      callback: (message: {
        type: string;
        id?: string;
        instance: FacebookPlayer;
      }) => void,
    ): void;
  };
}
const sdkWindow = window as Window & {
  FB?: FacebookSdk;
  fbAsyncInit?: () => void;
};

const video = readVideo("facebook");
if (!video || video.source.provider !== "facebook") {
  document.getElementById("status")!.textContent =
    "Couldn't load this Facebook video. Close the player and open it again.";
} else {
  const loop = createLoopPlayer("facebook", video);
  const screen = document.getElementById("screen")!;
  screen.classList.add("facebook");
  const root = document.createElement("div");
  root.id = "fb-root";
  document.body.prepend(root);
  const player = document.createElement("div");
  player.className = "fb-video";
  player.id = "practice-video";
  player.dataset.href = facebookVideoHref(video.source);
  player.dataset.width = String(
    Math.max(320, Math.min(1280, Math.round(screen.clientWidth || 560))),
  );
  player.dataset.allowfullscreen = "true";
  player.dataset.showText = "false";
  screen.append(player);

  const timer = window.setTimeout(
    () =>
      loop.status(
        "Facebook took too long to respond. Check that the video is public, then reopen the player.",
        true,
      ),
    15_000,
  );
  sdkWindow.fbAsyncInit = () => {
    const FB = sdkWindow.FB;
    if (!FB) return;
    FB.Event.subscribe("xfbml.ready", (message) => {
      if (message.type !== "video" || message.id !== "practice-video") return;
      clearTimeout(timer);
      const instance = message.instance;
      loop.attach({
        play: () => instance.play(),
        pause: () => instance.pause(),
        seek: (seconds) => instance.seek(seconds),
        time: () => instance.getCurrentPosition() || 0,
        duration: () => instance.getDuration() || 0,
        rates: () => [],
        rate: () => 1,
        setRate: () => {},
      });
      if (video.start) instance.seek(video.start);
      instance.subscribe("startedPlaying", () => loop.playingChanged(true));
      instance.subscribe("paused", () => loop.playingChanged(false));
      instance.subscribe("finishedPlaying", () => loop.ended());
      instance.subscribe("error", () =>
        loop.status(
          "Facebook couldn't play this video here. Only public videos can be embedded.",
          true,
        ),
      );
    });
    FB.init({ xfbml: true, version: "v21.0" });
  };
  const sdk = document.createElement("script");
  sdk.src = "https://connect.facebook.net/en_US/sdk.js";
  sdk.async = true;
  sdk.addEventListener("error", () => {
    clearTimeout(timer);
    loop.status(
      "Couldn't connect to Facebook. Try reopening the player.",
      true,
    );
  });
  document.head.append(sdk);
}
