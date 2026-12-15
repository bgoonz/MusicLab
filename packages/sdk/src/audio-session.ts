/**
 * The iPhone's audio session, from inside a tool. Safari and the iPhone app share one audio session
 * across the whole page, the app page that holds the microphone and the tool's frame alike, and
 * `navigator.audioSession.type` set in either one sets it for both:
 *
 * - "playback" plays through the silent switch (what a metronome wants) but turns the microphone
 *   off, so the app hears nothing (calibration "heard 2 of 8 clicks");
 * - "play-and-record" plays and listens at once.
 *
 * So the tool asks for play-and-record whenever the app says a microphone is open (the "capture"
 * input event) or its own lab.mic is listening, and playback otherwise. When that changes iOS
 * reconfigures the session and may suspend or interrupt the tool's audio context, which nothing
 * else would resume until the next tap (no count-in, no clicks): it is resumed here, and again
 * whenever it is interrupted, once the musician has started sound with a tap.
 *
 * Where there is no `navigator.audioSession` (every browser but Safari) this only resumes.
 */

export type AudioSessionType = "playback" | "play-and-record";

interface SessionLike {
  type: string;
}

export interface ContextLike {
  readonly state: string;
  resume(): Promise<void>;
  addEventListener(type: "statechange", listener: () => void): void;
}

export interface AudioSessionOptions {
  /** The page's `navigator.audioSession`, if it has one. */
  session?: () => SessionLike | undefined;
  /** The tool's sound context (Tone's raw context). */
  context?: () => ContextLike | null;
  /** Timers, for tests. */
  setTimeout?: (callback: () => void, ms: number) => unknown;
}

/** Retry resuming a while after a change: iOS reconfigures the session asynchronously. */
export const RESUME_RETRIES_MS = [0, 250, 1000] as const;

const pageSession = () =>
  (
    globalThis.navigator as
      | (Navigator & { audioSession?: SessionLike })
      | undefined
  )?.audioSession;

export function createAudioSession(options: AudioSessionOptions = {}) {
  const session = options.session ?? pageSession;
  const later =
    options.setTimeout ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  let appCapturing = false;
  let micActive = false;
  /** Sound was started by a tap at least once: only then may it be resumed without one. */
  let started = false;
  let watched: ContextLike | null = null;
  /** Asked first when the context is suspended: true when it was the musician's own Pause (lock-screen.ts). */
  let pausedByMusician: (() => boolean) | null = null;

  const capturing = () => appCapturing || micActive;

  /** Set the session type this page needs now. Never throws. */
  function apply() {
    try {
      const current = session();
      const wanted: AudioSessionType = capturing()
        ? "play-and-record"
        : "playback";
      if (current && current.type !== wanted) current.type = wanted;
    } catch {
      /* never block sound on this */
    }
  }

  function resume() {
    if (!started) return;
    const context = options.context?.() ?? null;
    if (!context) return;
    watch(context);
    if (context.state === "running" || context.state === "closed") return;
    void context.resume().catch(() => undefined);
  }

  function resumeSoon() {
    for (const ms of RESUME_RETRIES_MS) {
      if (ms === 0) resume();
      else later(resume, ms);
    }
  }

  /** Resume the context whenever iOS interrupts or suspends it (a call, the mic opening, a route change). */
  function watch(context: ContextLike) {
    if (watched === context) return;
    watched = context;
    context.addEventListener("statechange", () => {
      if (context.state === "suspended" && pausedByMusician?.()) return;
      if (context.state === "interrupted" || context.state === "suspended")
        resume();
    });
  }

  function changed() {
    apply();
    resumeSoon();
  }

  return {
    /** What the session should be now. */
    get type(): AudioSessionType {
      return capturing() ? "play-and-record" : "playback";
    },
    get capturing() {
      return capturing();
    },
    /** A tap started sound: set the session and keep the context going from now on. */
    unlocked() {
      started = true;
      apply();
      const context = options.context?.() ?? null;
      if (context) watch(context);
    },
    /** The app says whether any microphone is open on its page. */
    setAppCapturing(on: boolean) {
      if (appCapturing === on) return;
      appCapturing = on;
      changed();
    },
    /** This tool's own lab.mic started or stopped. */
    setMicActive(on: boolean) {
      if (micActive === on) return;
      micActive = on;
      changed();
    },
    /** Set the type again (before a tap starts sound). */
    apply,
    /** Resume the context now, if sound has started before. */
    resume,
    /**
     * Before resuming a suspended context, ask whether the musician suspended it (the lock screen's Pause,
     * lock-screen.ts): if so it stays as it is.
     */
    onSuspended(check: () => boolean) {
      pausedByMusician = check;
    },
  };
}

export type AudioSession = ReturnType<typeof createAudioSession>;

/**
 * Follow the app and the tool's own microphone: the "capture" input event (any microphone open on
 * the app page: this tool's, calibration, the tuner popup, the looper, takes) and lab.mic starting
 * or stopping. What createLab does; tests drive it with a stand-in host.
 */
export function connectAudioSession(
  session: AudioSession,
  sources: {
    onInput: (
      listener: (event: { kind: string; on?: boolean }) => void,
    ) => void;
    mic?: { onChange(listener: (active: boolean) => void): unknown };
  },
) {
  sources.onInput((event) => {
    if (event.kind === "capture") session.setAppCapturing(event.on === true);
  });
  sources.mic?.onChange((active) => session.setMicActive(active));
}
