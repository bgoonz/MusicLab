import {
  VideoSchema,
  VIDEO_PROVIDER_NAMES,
  type Video,
  type VideoPlayback,
  type VideoPlayerControl,
  type VideoProvider,
} from "@practice-lab/protocol";
import { connectBridge } from "./bridge";
import "../youtube.css";

declare const __APP_ORIGINS__: string[];

/** The app tells a stacked phone player to fold Start and end (VideoPanel). */
const compactHosts = new Set(__APP_ORIGINS__);
let isCompact = false;
window.addEventListener("message", (event) => {
  if (event.source !== window.parent || !compactHosts.has(event.origin)) return;
  const data = event.data as { type?: string; compact?: boolean } | null;
  if (!data || data.type !== "lab-video-compact") return;
  const compact = data.compact === true;
  // The app may say the same thing again: only a change folds or unfolds, so a fold the player opened stays open.
  if (compact === isCompact) return;
  isCompact = compact;
  document.documentElement.classList.toggle("compact", compact);
  const more = document.querySelector<HTMLDetailsElement>(".practice-more");
  if (more) more.open = !compact;
});

/** What a site's embedded player lets the practice controls do. */
export interface Driver {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  time(): number;
  duration(): number;
  /** Speeds the player offers; empty when it can't change speed. */
  rates(): number[];
  rate(): number;
  setRate(rate: number): void;
}

const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

/** The video the app asked for, from the page's fragment (never sent to a server). */
export function readVideo(provider: VideoProvider): Video | null {
  const params = new URLSearchParams(location.hash.slice(1));
  document.documentElement.dataset.theme =
    params.get("theme") === "dark" ? "dark" : "light";
  try {
    const parsed = VideoSchema.safeParse(
      JSON.parse(params.get("video") ?? "null"),
    );
    return parsed.success && parsed.data.source.provider === provider
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}

/** The closest speed a player offers, rounding toward normal speed as YouTube does. */
export function supportedRate(requested: number, options: number[]) {
  const candidates = options.filter((rate) =>
    requested >= 1
      ? rate >= 1 && rate <= requested
      : rate <= 1 && rate >= requested,
  );
  return (requested >= 1 ? candidates.at(-1) : candidates[0]) ?? 1;
}

/**
 * The practice controls under a site's player: a passage (start, end, marks), repeat with an
 * optional gap, speed where the site allows it, and a pass count. They also obey the tool through
 * the app (bridge) and report the player's state back.
 */
export function createLoopPlayer(provider: VideoProvider, video: Video) {
  const name = VIDEO_PROVIDER_NAMES[provider];
  const status = get("status");
  const start = get<HTMLInputElement>("start");
  const end = get<HTMLInputElement>("end");
  const repeat = get<HTMLInputElement>("repeat");
  const gapInput = get<HTMLInputElement>("gap");
  const speed = get<HTMLSelectElement>("rate");
  const speedLabel = get("rate-label");
  const controls = get<HTMLFieldSetElement>("controls");
  const currentTime = get("time");
  const passesText = get("passes");
  start.value = String(video.start ?? 0);
  end.value = video.end === undefined ? "" : String(video.end);
  repeat.checked = video.loop ?? false;
  gapInput.value = String(video.gap ?? 0);
  let active = {
    start: video.start ?? 0,
    end: video.end as number | undefined,
  };
  let playing = false;
  let player: Driver | undefined;
  let waitingForSeek = 0;
  let gapTimer = 0;
  /** Until then a time past the end is one from before the seek, said late: no pass. */
  let settled = 0;
  /** Where a seek in the gap went: the next pass begins there, when it is in the passage. */
  let soughtInGap: number | null = null;
  /** Not played yet, or played to its end: YouTube would start playing by itself on a seek. */
  let idle = true;
  /** Where to go once it plays: a seek asked for while `idle`, or the start of a passage set before the player came. */
  let held: number | null = null;
  let initialRate = video.rate;
  let passes = 0;
  let error = "";
  let lastSent = "";

  const setStatus = (text: string, isError = false) => {
    status.textContent = text;
    if (isError) error = text.slice(0, 300);
    report();
  };

  /** The gap as the player keeps it: the field takes any number that is typed. */
  const gapSeconds = () =>
    Math.min(10, Math.max(0, gapInput.valueAsNumber || 0));
  /** Where the video is, or will be when it plays. */
  const position = () => held ?? player?.time() ?? 0;

  function state(): VideoPlayback {
    const duration = player?.duration() ?? 0;
    return {
      provider,
      loaded: Boolean(player),
      playing,
      time: Math.min(86_400, Math.max(0, position())),
      duration: Math.min(86_400, Math.max(0, duration || 0)),
      rate: Math.min(2, Math.max(0.25, player?.rate() ?? 1)),
      start: active.start,
      end: active.end ?? null,
      loop: repeat.checked,
      gap: gapSeconds(),
      passes,
      ...(error ? { error } : {}),
    };
  }
  // Report changes at once, and the position at most four times a second.
  function report(force = false) {
    const next = state();
    const key = JSON.stringify({ ...next, time: Math.round(next.time * 4) });
    if (!force && key === lastSent) return;
    lastSent = key;
    bridge.send(next);
  }
  const bridge = connectBridge(apply, () => report(true));

  function syncRates() {
    if (!player) return;
    const options = player.rates();
    speedLabel.hidden = options.length < 2;
    if (options.length < 2) return;
    speed.replaceChildren(
      ...options.map((rate) => new Option(`${rate}×`, String(rate))),
    );
    speed.value = String(player.rate());
    if (initialRate !== undefined) {
      const requested = initialRate;
      initialRate = undefined;
      const supported = supportedRate(requested, options);
      player.setRate(supported);
      if (supported !== requested)
        setStatus(
          `${requested}× is unavailable. ${name} supports ${supported}× at that step.`,
        );
    }
  }

  function playFrom(from: number) {
    if (!player) return;
    clearTimeout(gapTimer);
    gapTimer = 0;
    held = null;
    waitingForSeek = performance.now() + 1_000;
    // Less for a very short passage, which has to end on time too.
    const length = active.end === undefined ? Infinity : active.end - from;
    settled =
      performance.now() + Math.min(300, (length * 500) / (player.rate() || 1));
    player.seek(from);
    player.play();
  }
  const playFromStart = () => playFrom(active.start);

  /** The gap is over: the next pass, unless Repeat was turned off meanwhile. */
  function nextPass() {
    gapTimer = 0;
    if (!repeat.checked) return report(true);
    const from = soughtInGap;
    if (
      from !== null &&
      from >= active.start &&
      (active.end === undefined || from < active.end)
    )
      playFrom(from);
    else playFromStart();
  }

  function finishPass() {
    if (!player) return;
    passes += 1;
    passesText.textContent = passes === 1 ? "1 pass" : `${passes} passes`;
    const gap = gapSeconds();
    if (!repeat.checked || gap > 0) {
      // Some players say they've paused a moment later; don't finish the same pass twice meanwhile.
      waitingForSeek = Infinity;
      player.pause();
      if (repeat.checked) {
        soughtInGap = null;
        gapTimer = window.setTimeout(nextPass, gap * 1000);
      }
    } else playFromStart();
    report(true);
  }

  function setRange(from: number, to: number | undefined) {
    active = { start: from, end: to };
    start.value = String(from);
    end.value = to === undefined ? "" : String(to);
    report();
  }

  function setRate(rate: number) {
    // Asked before the player came: it starts at that speed (syncRates).
    if (!player) {
      initialRate = rate;
      return;
    }
    const options = player.rates();
    if (options.length > 1) player.setRate(supportedRate(rate, options));
  }

  // The passage, Repeat, gap and speed are kept for a player that isn't here yet (TikTok's comes only with the
  // first press in it); only play, pause and seek need one.
  function apply(command: VideoPlayerControl) {
    const time = position();
    switch (command.action) {
      case "play":
        if (!player) return;
        if (
          time < active.start ||
          (active.end !== undefined && time >= active.end)
        )
          playFromStart();
        else {
          // In the gap: it plays now, and not again when the gap is over.
          clearTimeout(gapTimer);
          gapTimer = 0;
          if (held !== null) playFrom(held);
          else player.play();
        }
        break;
      case "pause":
        if (!player) return;
        clearTimeout(gapTimer);
        // Cleared, or playing on by hand would never watch the passage's end again (playingChanged).
        gapTimer = 0;
        player.pause();
        break;
      case "seek":
        if (!player) return;
        if (gapTimer) soughtInGap = command.time;
        if (idle && provider === "youtube") held = command.time;
        else player.seek(command.time);
        break;
      case "range":
        if (command.end !== null && command.end <= command.start) return;
        setRange(command.start, command.end ?? undefined);
        break;
      case "loop":
        repeat.checked = command.loop;
        break;
      case "gap":
        gapInput.value = String(command.gap);
        break;
      case "rate":
        setRate(command.rate);
        break;
      case "set": {
        const { start: from, end: to, loop, rate, gap } = command.settings;
        if (from !== undefined || to !== undefined) {
          const nextStart = from ?? active.start;
          const nextEnd = to === undefined ? active.end : (to ?? undefined);
          if (nextEnd === undefined || nextEnd > nextStart)
            setRange(nextStart, nextEnd);
        }
        if (loop !== undefined) repeat.checked = loop;
        if (gap !== undefined) gapInput.value = String(gap);
        if (rate !== undefined) setRate(rate);
        break;
      }
    }
    report(true);
  }

  get("play").addEventListener("click", () => {
    if (!player) return;
    const from = start.value === "" ? 0 : start.valueAsNumber;
    const to = end.value === "" ? undefined : end.valueAsNumber;
    const duration = player.duration();
    const valid =
      start.validity.valid &&
      end.validity.valid &&
      Number.isFinite(from) &&
      (to === undefined || (Number.isFinite(to) && to > from)) &&
      (!duration || (from < duration && (to === undefined || to <= duration)));
    if (!valid) {
      setStatus(
        "Enter a start and end within the video. The end must be after the start.",
      );
      return;
    }
    active = { start: from, end: to };
    setStatus("");
    playFromStart();
  });
  get("mark-start").addEventListener("click", () => {
    if (player) start.value = String(Number(position().toFixed(2)));
  });
  get("mark-end").addEventListener("click", () => {
    // Rounded down: a hundredth past the song's end isn't a loop.
    if (player) end.value = String(Math.floor(position() * 100 + 1e-6) / 100);
  });
  repeat.addEventListener("change", () => report());
  gapInput.addEventListener("change", () => {
    gapInput.value = String(gapSeconds());
    report();
  });
  speed.addEventListener("change", () => {
    if (!player) return;
    initialRate = undefined;
    setStatus("");
    const requested = Number(speed.value);
    speed.value = String(player.rate());
    player.setRate(requested);
  });

  // Sites forget an end point after a seek, so the passage end is enforced on the player's clock.
  window.setInterval(() => {
    if (!player) return;
    const time = position();
    currentTime.textContent = `${time.toFixed(1)} s`;
    if (playing && active.end !== undefined) {
      if (time < active.end && waitingForSeek !== Infinity) waitingForSeek = 0;
      if (
        time >= active.end &&
        performance.now() >= Math.max(waitingForSeek, settled)
      )
        finishPass();
    }
    report();
  }, 60);

  return {
    /** The site's player is ready for commands. */
    attach(driver: Driver) {
      player = driver;
      // The passage was moved before the player came: the site's player may be cued at the old start.
      if (active.start !== (video.start ?? 0)) held = active.start;
      controls.disabled = false;
      speedLabel.hidden = driver.rates().length < 2;
      // A slow start said it took too long; it's here now.
      error = "";
      setStatus("");
      report(true);
    },
    playingChanged(now: boolean) {
      playing = now;
      if (now) {
        idle = false;
        // Played by hand in the site's player.
        if (held !== null && player) {
          const to = held;
          held = null;
          waitingForSeek = performance.now() + 1_000;
          player.seek(to);
        }
      }
      if (now && error) {
        error = "";
        setStatus("");
      }
      // Played again by hand after a pass stopped: watch the end again.
      if (now && waitingForSeek === Infinity && !gapTimer)
        waitingForSeek = performance.now() + 300;
      if (now) syncRates();
      report(true);
    },
    /** Cued or started: the speeds on offer are known now. */
    syncRates,
    /** The video reached its own end. */
    ended() {
      playing = false;
      idle = true;
      // It can end at the passage's own end before the check above comes round (once a second in a hidden tab):
      // that is the end of a pass too, unless this pass was already counted.
      if (performance.now() >= Math.max(waitingForSeek, settled)) finishPass();
      else report(true);
    },
    rateChanged(rate: number) {
      speed.value = String(rate);
      report(true);
    },
    /** A plain-language message under the player; `isError` also tells the tool. */
    status: setStatus,
    get active() {
      return active;
    },
  };
}
