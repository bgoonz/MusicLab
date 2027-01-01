/**
 * One AudioContext for a live lesson. Every context runs its own audio thread, so the metronome,
 * the recording mix and the level meter used to cost three; on a laptop already encoding video
 * (and maybe running a tool) that was enough to crackle. They now share this one.
 *
 * `clickBus` carries the shared metronome: it plays to the speakers and also feeds the recording,
 * so a recorded lesson has the click both people played to.
 */

interface LiveAudio {
  context: AudioContext;
  /** The metronome's output: connected to the speakers, and tapped by the recorder. */
  clickBus: GainNode;
}

let shared: LiveAudio | null = null;

export function liveAudio(): LiveAudio {
  if (shared && shared.context.state !== "closed") return shared;
  const context = new AudioContext({
    latencyHint: "interactive",
    sampleRate: 48_000,
  });
  const clickBus = context.createGain();
  clickBus.connect(context.destination);
  shared = { context, clickBus };
  context.addEventListener("statechange", () => {
    if (document.visibilityState === "visible") resumeLiveAudio();
  });
  return shared;
}

/** Resume the context (browsers start it suspended until a click). Safe to call often. */
export function resumeLiveAudio() {
  // "interrupted" is Safari's own state (a phone call, Siri), outside the TypeScript type.
  const state = shared?.context.state as string | undefined;
  if (shared && (state === "suspended" || state === "interrupted"))
    void shared.context.resume().catch(() => {});
}

/**
 * While a lesson is on: brings its sound back after the phone took it away (a call, Siri, another app in front), which
 * the browser doesn't always do by itself. A recording then went on without sound. Returns the cleanup.
 */
export function keepLiveAudio(
  microphone: Pick<
    MediaStreamTrack,
    "addEventListener" | "removeEventListener"
  > | null,
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  > = document,
): () => void {
  const recover = () => {
    if (page.visibilityState === "visible") resumeLiveAudio();
  };
  page.addEventListener("visibilitychange", recover);
  microphone?.addEventListener("unmute", recover);
  return () => {
    page.removeEventListener("visibilitychange", recover);
    microphone?.removeEventListener("unmute", recover);
  };
}

/**
 * How late a sound scheduled now actually reaches the ears, in seconds: the context's own buffer
 * plus the output device's (Bluetooth headphones add 150 ms or more). The shared metronome plays
 * this much early so both people hear the click at the agreed moment.
 */
export function outputDelay(context: AudioContext): number {
  const base = Number.isFinite(context.baseLatency) ? context.baseLatency : 0;
  const output = Number.isFinite(context.outputLatency)
    ? context.outputLatency
    : 0;
  return Math.max(0, Math.min(0.5, base + output));
}

/** Close the shared context when the lesson page goes away. */
export function closeLiveAudio() {
  const current = shared;
  shared = null;
  if (current && current.context.state !== "closed")
    void current.context.close().catch(() => {});
}
