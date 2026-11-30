import { YouTubeVideoSchema, type YouTubeVideo } from "@practice-lab/protocol";
import "./youtube.css";

interface Player {
  cueVideoById(video: { videoId: string; startSeconds: number; endSeconds?: number }): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getAvailablePlaybackRates(): number[];
  getPlaybackRate(): number;
  setPlaybackRate(rate: number): void;
}
interface PlayerEvent<T = undefined> { target: Player; data: T }
interface YouTubeApi {
  Player: new (iframe: HTMLIFrameElement, options: {
    events: {
      onReady(event: PlayerEvent): void;
      onStateChange(event: PlayerEvent<number>): void;
      onPlaybackRateChange(event: PlayerEvent<number>): void;
      onError(): void;
      onAutoplayBlocked(): void;
    };
  }) => Player;
}
const apiWindow = window as Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void };
const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = get("status");
const params = new URLSearchParams(location.hash.slice(1));
const number = (key: string) => params.has(key) ? Number(params.get(key)) : undefined;
const parsed = YouTubeVideoSchema.safeParse({
  videoId: params.get("videoId"),
  start: number("start"),
  end: number("end"),
  rate: number("rate"),
  loop: params.get("loop") === "true",
});
document.documentElement.dataset.theme = params.get("theme") === "dark" ? "dark" : "light";

function setup(video: YouTubeVideo) {
  const start = get<HTMLInputElement>("start");
  const end = get<HTMLInputElement>("end");
  const repeat = get<HTMLInputElement>("repeat");
  const speed = get<HTMLSelectElement>("rate");
  const controls = get<HTMLFieldSetElement>("controls");
  const currentTime = get("time");
  start.value = String(video.start ?? 0);
  end.value = video.end === undefined ? "" : String(video.end);
  repeat.checked = video.loop ?? false;
  let active = { start: video.start ?? 0, end: video.end };
  let playing = false;
  let player: Player | undefined;
  let waitingForSeek = 0;
  let initialRate = video.rate;

  function syncSpeed(target: Player) {
    const rates = target.getAvailablePlaybackRates();
    const actual = target.getPlaybackRate();
    const options = rates.length ? rates : [1];
    speed.replaceChildren(...options.map((rate) => new Option(`${rate}×`, String(rate))));
    speed.value = String(actual);
    speed.disabled = options.length < 2;
    if (initialRate !== undefined && options.length > 1) {
      const requested = initialRate;
      initialRate = undefined;
      // Match the API's documented rounding toward normal speed.
      const candidates = options.filter((rate) => requested >= 1 ? rate >= 1 && rate <= requested : rate <= 1 && rate >= requested);
      const supported = (requested >= 1 ? candidates.at(-1) : candidates[0]) ?? 1;
      target.setPlaybackRate(supported);
      if (supported !== requested) status.textContent = `${requested}× is unavailable. YouTube supports ${supported}× at that step.`;
    }
  }

  function playFromStart(target: Player) {
    waitingForSeek = performance.now() + 1_000;
    target.seekTo(active.start, true);
    target.playVideo();
  }

  get("play").addEventListener("click", () => {
    if (!player) return;
    const from = start.value === "" ? 0 : start.valueAsNumber;
    const to = end.value === "" ? undefined : end.valueAsNumber;
    const duration = player.getDuration();
    const valid = start.validity.valid && end.validity.valid && Number.isFinite(from)
      && (to === undefined || (Number.isFinite(to) && to > from))
      && (!duration || (from < duration && (to === undefined || to <= duration)));
    if (!valid) {
      status.textContent = "Enter a start and end within the video. The end must be after the start.";
      return;
    }
    active = { start: from, end: to };
    status.textContent = "";
    playFromStart(player);
  });
  get("mark-start").addEventListener("click", () => {
    if (player) start.value = String(Number(player.getCurrentTime().toFixed(2)));
  });
  get("mark-end").addEventListener("click", () => {
    if (player) end.value = String(Number(player.getCurrentTime().toFixed(2)));
  });
  speed.addEventListener("change", () => {
    if (!player) return;
    initialRate = undefined;
    status.textContent = "";
    const requested = Number(speed.value);
    speed.value = String(player.getPlaybackRate());
    player.setPlaybackRate(requested);
  });

  // Native cueing sets the starting point. YouTube clears its endSeconds after seekTo,
  // so enforce the active end using the player's clock without reloading or resetting speed.
  window.setInterval(() => {
    if (!player) return;
    const time = player.getCurrentTime();
    currentTime.textContent = `${time.toFixed(1)} s`;
    if (!playing || active.end === undefined) return;
    if (time < active.end) waitingForSeek = 0;
    if (time < active.end || performance.now() < waitingForSeek) return;
    if (repeat.checked) playFromStart(player);
    else player.pauseVideo();
  }, 60);

  const iframe = document.createElement("iframe");
  iframe.title = "YouTube video";
  iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
  iframe.allowFullscreen = true;
  const embed = new URL(`https://www.youtube-nocookie.com/embed/${video.videoId}`);
  embed.search = new URLSearchParams({ enablejsapi: "1", origin: location.origin, playsinline: "1", rel: "0" }).toString();
  iframe.src = embed.href;
  get("screen").append(iframe);
  const api = document.createElement("script");
  api.src = "https://www.youtube.com/iframe_api";
  const timer = window.setTimeout(() => {
    status.textContent = "YouTube took too long to respond. Try reopening the player.";
  }, 12_000);
  api.addEventListener("error", () => {
    clearTimeout(timer);
    status.textContent = "Couldn't connect to YouTube. Try reopening the player.";
  });
  apiWindow.onYouTubeIframeAPIReady = () => {
    if (!apiWindow.YT) return;
    new apiWindow.YT.Player(iframe, {
      events: {
        onReady({ target }) {
          clearTimeout(timer);
          player = target;
          controls.disabled = false;
          status.textContent = "";
          target.cueVideoById({ videoId: video.videoId, startSeconds: active.start, endSeconds: active.end });
        },
        onStateChange({ data, target }) {
          playing = data === 1;
          if (data === 1 || data === 5) syncSpeed(target);
          if (data === 0 && repeat.checked) playFromStart(target);
        },
        onPlaybackRateChange({ data }) { speed.value = String(data); },
        onError() {
          clearTimeout(timer);
          status.textContent = "YouTube couldn't play this video here. Check that the video allows embeds.";
        },
        onAutoplayBlocked() { status.textContent = "Press Play inside the YouTube player to start playback."; },
      },
    });
  };
  document.head.append(api);
}

if (parsed.success) setup(parsed.data);
else status.textContent = "This YouTube video or passage is invalid.";
