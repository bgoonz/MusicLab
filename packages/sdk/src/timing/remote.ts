/**
 * Play and Stop from outside the tool, in a browser (pass 3 H2, "hands-free"): a headset's button, a
 * Bluetooth remote or foot switch that sends media keys, a keyboard's media keys, and the lock screen or
 * the browser's own media controls. Browsers send these to the page through `navigator.mediaSession`.
 *
 * - **Only where the host asks** (`mediaSession` in the host's init: the website and a downloaded tool
 *   file). The iPhone app has its own lock-screen controls (lock-screen.ts, phone app plan M12), and the
 *   1.0 app sends nothing, so this never runs inside the app.
 * - **Browsers only route media keys to a page that plays a media element**, never to Web Audio alone
 *   (Chrome also ignores one shorter than 5 seconds). So while the tool makes music, a looping
 *   10-second `<audio>` of silence plays too, and it pauses when the music stops. Its samples are all
 *   zero, so nothing more is heard, and it never starts before the musician's own first press.
 * - **What a press does** is what the K key does (ui/keys.ts): Play presses the tool's Start/Stop
 *   button, as one headset button would. A tool with its own play and stop (the Looper) passes them to
 *   `lab.remote.handle()`. Pause never starts anything: it presses the button only when it reads as
 *   Stop, and otherwise stops what is playing (lab.clock, every sound and drone, the Looper's loop and
 *   lab.media); with no button at all, Play plays a stopped Looper's loop.
 * - Whether the tool is playing (the lock screen's Play or Pause) is read from what the SDK sees: the
 *   clock, a drone, a note in the last few seconds, the Looper and lab.media.
 *
 * Nothing here may stop a tool: every browser call is guarded and failures are ignored.
 */

/** A note within this long counts as still playing (a scale, a chord, a question's notes). */
export const SOUND_TAIL_MS = 3000;
/** The silent loop: long enough that Chrome treats it as content, not a notification sound. */
export const SILENCE_SECONDS = 10;
const SILENCE_RATE = 8000;

export interface MediaSessionLike {
  metadata: unknown;
  playbackState?: string;
  setActionHandler(action: string, handler: (() => void) | null): void;
}

/** The silent `<audio>` (a stand-in in tests). */
export interface SilentPlayer {
  play(): Promise<void> | void;
  pause(): void;
}

interface ClockLike {
  readonly running: boolean;
  stop(): void;
  on(event: "start" | "stop", listener: () => void): unknown;
}

interface LooperLike {
  readonly state: { status: string; length: number };
  play(): Promise<void>;
  stop(): Promise<void>;
  onChange(listener: (state: { status: string }) => void): unknown;
}

interface MediaLike {
  readonly state: { playing: boolean; loaded: boolean };
  pause(): Promise<void>;
  onChange(listener: (state: { playing: boolean }) => void): unknown;
}

/** A tool's own Play and Stop for the remote's buttons (lab.remote.handle). */
export interface RemoteHandlers {
  play?: () => unknown;
  pause?: () => unknown;
}

export interface RemoteSources {
  /** The tool's title, shown in the browser's media controls and on the lock screen. */
  title: string;
  clock: ClockLike;
  sound: { stopAll(): void };
  looper?: LooperLike;
  media?: MediaLike;
  /** The tool's Start/Stop button (keys.ts's startStopTarget). */
  startStop?: () => HTMLButtonElement | null;
  mediaSession?: () => MediaSessionLike | undefined;
  metadata?: (init: { title: string; artist: string }) => unknown;
  silence?: () => SilentPlayer | null;
  /** Calls `retry` once on the musician's next press (a play() the browser refused without one). */
  onNextPress?: (retry: () => void) => void;
  now?: () => number;
  setTimeout?: (callback: () => void, ms: number) => unknown;
}

const LOOPER_BUSY = new Set(["playing", "recording", "overdubbing", "waiting"]);

/** A button that reads as Stop: pressing it can only stop something. */
export function readsAsStop(button: Element): boolean {
  if (button.getAttribute("aria-pressed") === "true") return true;
  const play = button.closest("lab-play-button") as
    | (Element & { playing?: boolean })
    | null;
  if (play) return play.playing === true;
  const label = (
    button.getAttribute("aria-label") ||
    button.textContent ||
    ""
  ).trim();
  return /^(stop|pause)\b/i.test(label);
}

export function connectRemote(sources: RemoteSources) {
  const now = sources.now ?? (() => performance.now());
  const later =
    sources.setTimeout ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  const session = safely(() => (sources.mediaSession ?? pageSession)(), null);
  let lastSound = -Infinity;
  let drones = 0;
  let playing = false;
  let custom: RemoteHandlers | null = null;
  let silence: SilentPlayer | null | undefined;
  let silenceOn = false;

  const isPlaying = () =>
    sources.clock.running ||
    drones > 0 ||
    now() - lastSound < SOUND_TAIL_MS ||
    LOOPER_BUSY.has(sources.looper?.state.status ?? "") ||
    Boolean(sources.media?.state.playing);

  function setSilence(on: boolean) {
    if (on === silenceOn) return;
    silenceOn = on;
    if (silence === undefined)
      silence = safely(() => (sources.silence ?? silentAudio)(), null);
    if (!silence) return;
    if (!on) {
      safely(() => silence!.pause(), undefined);
      return;
    }
    const start = () => {
      if (!silenceOn || !silence) return;
      try {
        const started = silence.play();
        if (started && typeof started.catch === "function")
          started.catch(() => {
            // Refused without a press (Safari): try again on the next one, if still playing.
            (sources.onNextPress ?? nextPress)(start);
          });
      } catch {
        /* never block the tool on this */
      }
    };
    start();
  }

  function update() {
    const next = isPlaying();
    if (next !== playing) {
      playing = next;
      if (session)
        safely(() => {
          session.playbackState = next ? "playing" : "paused";
        }, undefined);
      setSilence(next);
    }
  }

  /** Check again once a note's tail has passed. */
  function soonAfter(ms: number) {
    later(update, ms + 20);
  }

  function hardStop() {
    safely(() => {
      if (sources.clock.running) sources.clock.stop();
    }, undefined);
    safely(() => sources.sound.stopAll(), undefined);
    drones = 0;
    lastSound = -Infinity;
    const looper = sources.looper;
    if (looper && LOOPER_BUSY.has(looper.state.status))
      safely(() => void looper.stop().catch(() => undefined), undefined);
    if (sources.media?.state.playing)
      safely(
        () => void sources.media!.pause().catch(() => undefined),
        undefined,
      );
    update();
  }

  function play() {
    if (custom?.play) return void safely(() => custom!.play!(), undefined);
    const button = safely(() => sources.startStop?.() ?? null, null);
    // One button on a headset: Play when stopped, and the tool's Stop when it is going (a tuner
    // listening, which the SDK can't count as playing).
    if (button) return void button.click();
    const looper = sources.looper;
    if (looper && looper.state.status === "stopped" && looper.state.length > 0)
      safely(() => void looper.play().catch(() => undefined), undefined);
  }

  function pause() {
    if (custom?.pause) return void safely(() => custom!.pause!(), undefined);
    const button = safely(() => sources.startStop?.() ?? null, null);
    if (button && readsAsStop(button)) {
      button.click();
      // A Stop that didn't stop the clock or drones (a tool whose button meant something else).
      later(() => {
        if (sources.clock.running || drones > 0) hardStop();
      }, 0);
      return;
    }
    hardStop();
  }

  // What the browser shows, and what its buttons do.
  if (session) {
    safely(() => {
      const metadata = sources.metadata ?? defaultMetadata;
      const value = metadata({ title: sources.title, artist: "Practice Lab" });
      if (value !== undefined) session.metadata = value;
    }, undefined);
    for (const [action, handler] of [
      ["play", play],
      ["pause", pause],
      ["stop", pause],
    ] as const) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* an action this browser doesn't know */
      }
    }
  }

  sources.clock.on("start", update);
  sources.clock.on("stop", update);
  safely(() => sources.looper?.onChange(() => update()), undefined);
  safely(() => sources.media?.onChange(() => update()), undefined);

  return {
    /** A note or chord was played: playing for a few seconds. */
    sounded() {
      lastSound = now();
      update();
      soonAfter(SOUND_TAIL_MS);
    },
    /** A drone started; call the returned function when it stops. */
    droneStarted(): () => void {
      drones++;
      update();
      let stopped = false;
      return () => {
        if (stopped) return;
        stopped = true;
        drones = Math.max(0, drones - 1);
        update();
      };
    },
    /** Everything was silenced (lab.sound.stopAll). */
    stoppedAll() {
      drones = 0;
      lastSound = -Infinity;
      update();
    },
    /** The tool's own Play and Stop; returns a function that goes back to the built-in ones. */
    handle(handlers: RemoteHandlers): () => void {
      const mine = { ...handlers };
      custom = mine;
      return () => {
        if (custom === mine) custom = null;
      };
    },
    /** Whether the SDK counts the tool as playing (what the lock screen shows). */
    get playing() {
      return isPlaying();
    },
    /** Whether a browser media session is connected here. */
    get active() {
      return Boolean(session);
    },
    /** The action handlers, as the browser calls them (tests). */
    press(action: "play" | "pause" | "stop") {
      if (action === "play") play();
      else pause();
    },
  };
}

export type Remote = ReturnType<typeof connectRemote>;

function safely<T>(run: () => T, fallback: T): T {
  try {
    return run();
  } catch {
    return fallback;
  }
}

function pageSession(): MediaSessionLike | undefined {
  return (
    globalThis.navigator as
      | (Navigator & { mediaSession?: MediaSessionLike })
      | undefined
  )?.mediaSession;
}

function defaultMetadata(init: { title: string; artist: string }) {
  const Metadata = (
    globalThis as { MediaMetadata?: new (init: object) => unknown }
  ).MediaMetadata;
  return Metadata ? new Metadata(init) : undefined;
}

function nextPress(retry: () => void) {
  if (typeof document === "undefined") return;
  const once = () => {
    for (const type of ["pointerup", "keydown"])
      document.removeEventListener(type, once, true);
    retry();
  };
  for (const type of ["pointerup", "keydown"])
    document.addEventListener(type, once, true);
}

/** A WAV of silence: 8-bit mono, every sample at the midpoint (128). */
export function silentWav(
  seconds = SILENCE_SECONDS,
  rate = SILENCE_RATE,
): Uint8Array<ArrayBuffer> {
  const samples = Math.round(seconds * rate);
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i);
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate, true); // bytes a second
  view.setUint16(32, 1, true); // bytes a frame
  view.setUint16(34, 8, true); // bits a sample
  text(36, "data");
  view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  return bytes;
}

function silentAudio(): SilentPlayer | null {
  if (typeof document === "undefined" || typeof Blob === "undefined")
    return null;
  const audio = document.createElement("audio");
  audio.src = URL.createObjectURL(
    new Blob([silentWav()], { type: "audio/wav" }),
  );
  audio.loop = true;
  audio.preload = "auto";
  audio.setAttribute("aria-hidden", "true");
  audio.dataset.labRemote = "";
  audio.style.display = "none";
  document.body.append(audio);
  return audio;
}
