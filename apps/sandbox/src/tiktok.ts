import { createLoopPlayer, readVideo } from "./players/loop";

/**
 * TikTok's embed player (developers.tiktok.com/doc/embed-player): play, pause, seek and the current
 * time over postMessage; it has no speed control. Checked on 2 December 2026: the player sends only
 * "[tea-sdk]ready" on load, and `onPlayerReady` (after which it obeys play/pause/seekTo) only once the
 * person has pressed play inside it, whatever the embedding site. So the page asks for that first tap,
 * and the practice controls take over from then on.
 */
const TIKTOK = "https://www.tiktok.com";

const video = readVideo("tiktok");
if (!video || video.source.provider !== "tiktok") {
  document.getElementById("status")!.textContent =
    "Couldn't load this TikTok video. Close the player and open it again.";
} else {
  const loop = createLoopPlayer("tiktok", video);
  const screen = document.getElementById("screen")!;
  screen.classList.add("portrait");
  const iframe = document.createElement("iframe");
  iframe.title = "TikTok video";
  iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  const embed = new URL(`/player/v1/${video.source.id}`, TIKTOK);
  embed.search = new URLSearchParams({
    controls: "1",
    progress_bar: "1",
    play_button: "1",
    timestamp: "1",
    loop: "0",
    autoplay: "0",
    music_info: "1",
    description: "1",
    rel: "0",
    native_context_menu: "0",
    closed_caption: "1",
  }).toString();
  iframe.src = embed.href;
  screen.append(iframe);

  let time = 0;
  let duration = 0;
  let started = false;
  let pendingSeek: number | null = video.start ?? null;
  const send = (type: string, value?: number) =>
    iframe.contentWindow?.postMessage(
      {
        type,
        ...(value === undefined ? {} : { value }),
        "x-tiktok-player": true,
      },
      TIKTOK,
    );

  const TAP_FIRST =
    "Press ▶ in the TikTok player once. TikTok lets the practice controls in only after that.";
  let loaded = false;
  const timer = window.setTimeout(() => {
    if (!loaded)
      loop.status(
        "TikTok took too long to respond. Try reopening the player.",
        true,
      );
  }, 15_000);
  const ERRORS: Record<number, string> = {
    1001: "TikTok couldn't find this video. Check the link, and that the video is public.",
    2001: "TikTok's servers couldn't play this video right now. Try again later.",
    3001: "TikTok couldn't play this video here.",
    3002: "Press Play inside the TikTok player to start playback.",
  };

  window.addEventListener("message", (event) => {
    if (event.source !== iframe.contentWindow || event.origin !== TIKTOK)
      return;
    if (event.data === "[tea-sdk]ready" && !loaded) {
      loaded = true;
      loop.status(TAP_FIRST);
      return;
    }
    const data = event.data as {
      type?: unknown;
      value?: unknown;
      "x-tiktok-player"?: unknown;
    } | null;
    if (!data || typeof data !== "object" || typeof data.type !== "string")
      return;
    switch (data.type) {
      case "onPlayerReady":
        clearTimeout(timer);
        loaded = true;
        loop.attach({
          play: () => send("play"),
          pause: () => send("pause"),
          seek: (seconds) => {
            if (started) send("seekTo", seconds);
            else pendingSeek = seconds;
            time = seconds;
          },
          time: () => time,
          duration: () => duration,
          rates: () => [],
          rate: () => 1,
          setRate: () => {},
        });
        break;
      case "onStateChange": {
        const value = Number(data.value);
        if (value === 1 && !started) {
          started = true;
          if (pendingSeek !== null && pendingSeek > 0)
            send("seekTo", pendingSeek);
          pendingSeek = null;
        }
        if (value === 0) loop.ended();
        else if (value === 1 || value === 2) loop.playingChanged(value === 1);
        break;
      }
      case "onCurrentTime": {
        const value = data.value as {
          currentTime?: unknown;
          duration?: unknown;
        } | null;
        if (
          value &&
          typeof value.currentTime === "number" &&
          Number.isFinite(value.currentTime)
        )
          time = value.currentTime;
        if (
          value &&
          typeof value.duration === "number" &&
          Number.isFinite(value.duration)
        )
          duration = value.duration;
        break;
      }
      case "onPlayerError": {
        clearTimeout(timer);
        const value = data.value as { errorCode?: unknown } | null;
        const code = typeof value?.errorCode === "number" ? value.errorCode : 0;
        loop.status(
          ERRORS[code] ?? "TikTok couldn't play this video here.",
          code !== 3002,
        );
        break;
      }
    }
  });
}
