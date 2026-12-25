/**
 * Which microphones are open on this page, and the iPhone audio session that follows from it.
 *
 * On an iPhone the app page and every tool frame share one audio session. A page that plays (the
 * SDK's metronome) wants "playback", which sounds through the silent switch; a page that listens
 * needs "play-and-record", or the microphone hears nothing. Before 1.0 (3) the tool frame set
 * "playback" on every tap while the app page was listening: calibration heard 2 of 8 clicks and Gap
 * Click Ramp went silent. So:
 *
 * - every getUserMedia with audio on this page is counted (installCaptureTracking wraps it once, so
 *   the tools' broker, calibration, the looper, takes, /audio and live lessons are all covered);
 * - while any is open, this page asks for play-and-record, the native app sets its AVAudioSession
 *   to match (native/audio-session.ts), and listeners hear about it, so the sandbox controller can
 *   tell the tool's SDK (the "capture" input event);
 * - when the last one closes, back to playback;
 * - and just before any getUserMedia with audio, play-and-record: on a page set to "playback" WebKit
 *   refuses the microphone outright. 1.0 (3) didn't, so the second microphone a page opened (the
 *   Looper's Record after its permission check) failed with "AudioSession category is not
 *   compatible with audio capture".
 *
 * The silent switch (Bryan, 15 December: "sometimes no sound", always with the switch on). Until a
 * microphone had opened and closed, this page's type stayed "auto", and WebKit plays Web Audio under
 * "auto" as ambient sound, which the silent switch mutes: the Looper's playback, a musician's own
 * file in Loop a Passage, a routine's chime and /audio's count-in, and a tool sounding before its
 * first tap. WebKit's ambient choice also took the app's native `.playback` away until the next
 * headphone change (AudioSessionPlugin.swift now puts it back). So `preferPlayback()` sets
 * "playback" at start-up (installCaptureTracking) and again just before the page's own sound
 * starts, whenever no microphone is open. In Safari too, not only the app: the tool frame's SDK
 * already sets "playback" in Safari on every tap, and the two frames share one session, so "auto"
 * here only made the same sound play or not depending on what was tapped first.
 */

type SessionLike = { type: string };

/** What the native app does with the session (set by native/shell.ts in the iPhone app only). */
export interface NativeAudioSession {
  setCapturing(on: boolean): Promise<void> | void;
  describe(): Promise<Record<string, unknown>>;
}

let open = 0;
let native: NativeAudioSession | null = null;
/** When this page last changed the audio session itself (performance.now() ms), or null. */
let ownChangeAt: number | null = null;

const clock = () => globalThis.performance?.now?.() ?? Date.now();

/** Note that the page itself is changing the audio session now (a microphone asked for, opened or closed). */
function stampOwnChange() {
  ownChangeAt = clock();
}

/**
 * When this page last changed the iPhone's audio session itself: asked for a microphone, or opened or
 * closed the last one (performance.now() ms), or null. iOS answers the switch to play-and-record and back
 * with an "interruption began" of its own (TestFlight 1.0.1 (37): Overdub stopped "because the phone
 * needed the sound"), which services/phone-sound.ts then doesn't count as a call.
 */
export function ownSessionChangeAt(): number | null {
  return ownChangeAt;
}
const listeners = new Set<(capturing: boolean) => void>();

const pageSession = () =>
  (
    globalThis.navigator as
      | (Navigator & { audioSession?: SessionLike })
      | undefined
  )?.audioSession;

function applyType(capturing: boolean) {
  try {
    const session = pageSession();
    const wanted = capturing ? "play-and-record" : "playback";
    if (session && session.type !== wanted) session.type = wanted;
  } catch {
    /* never block the microphone on this */
  }
}

function changed(capturing: boolean) {
  stampOwnChange();
  applyType(capturing);
  try {
    void Promise.resolve(native?.setCapturing(capturing)).catch(() => {});
  } catch {
    /* the native side is a nicety */
  }
  for (const listener of [...listeners]) {
    try {
      listener(capturing);
    } catch {
      /* one listener can't stop the others */
    }
  }
}

/**
 * Ask for "playback" (sound through the silent switch) unless a microphone is open, when it stays
 * play-and-record. Call at start-up and just before this page starts its own sound. Never throws.
 */
export function preferPlayback() {
  if (open === 0) applyType(false);
}

/** Whether any microphone is open on this page. */
export function isCapturing() {
  return open > 0;
}

/** Hear when the page starts or stops listening. Returns an unsubscribe function. */
export function onCaptureChange(listener: (capturing: boolean) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Count one open microphone. Call the returned function (any number of times) when it closes. */
export function holdCapture(): () => void {
  open += 1;
  if (open === 1) changed(true);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    open = Math.max(0, open - 1);
    if (open === 0) changed(false);
  };
}

/** Hold the capture until every audio track of `stream` has stopped or ended. Returns the stream. */
export function trackStream<S extends MediaStream>(stream: S): S {
  const tracks = stream.getAudioTracks?.() ?? [];
  if (!tracks.length) return stream;
  const release = holdCapture();
  let live = tracks.length;
  for (const track of tracks) {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      live -= 1;
      if (live === 0) release();
    };
    // stop() fires no "ended" event, so wrap this track's own stop.
    const stop = track.stop.bind(track);
    track.stop = () => {
      stop();
      finish();
    };
    track.addEventListener?.("ended", finish);
  }
  return stream;
}

/**
 * WebKit's refusal when the page's audio session can't record (its `audioSession.type` is "playback"
 * or "ambient"): an InvalidStateError, or on some versions a NotAllowedError with the same message.
 */
export function isSessionRefusal(error: unknown): boolean {
  const message = String(
    (error as { message?: unknown } | null)?.message ?? "",
  );
  return /audio ?session category/i.test(message);
}

const WRAPPED = Symbol.for("practice-lab.capture-tracking");

/**
 * Count every microphone this page opens. Idempotent; a page without getUserMedia is left alone.
 * Installed once at start-up, before anything can ask for the microphone. Returns whether it is in
 * place.
 *
 * The wrapper goes on MediaDevices.prototype, not on `navigator.mediaDevices` itself: in the iPhone
 * app's WebKit the object `navigator.mediaDevices` returns later need not be the one patched at
 * start-up (a property set on it was gone by the time a tool opened the microphone). An object whose
 * own getUserMedia was replaced (a test's stand-in) is wrapped where it is.
 */
export function installCaptureTracking(
  devices: MediaDevices | undefined = globalThis.navigator?.mediaDevices,
): boolean {
  // Out of "auto" (ambient, muted by the silent switch) before anything plays.
  preferPlayback();
  if (!devices?.getUserMedia) return false;
  const own = Object.prototype.hasOwnProperty.call(devices, "getUserMedia");
  const target = (own ? devices : Object.getPrototypeOf(devices)) as Record<
    string | symbol,
    unknown
  > | null;
  if (!target) return false;
  if (target[WRAPPED]) return true;
  const original = target.getUserMedia as MediaDevices["getUserMedia"];
  const wrapped = async function (
    this: MediaDevices | undefined,
    constraints?: MediaStreamConstraints,
  ) {
    const self = this ?? devices;
    if (!constraints?.audio)
      return trackStream(await original.call(self, constraints));
    // Before WebKit looks: a page whose audioSession is "playback" can't open a microphone at all
    // ("AudioSession category is not compatible with audio capture"). Synchronous, so a tap that
    // asked for the microphone still counts as one.
    stampOwnChange();
    applyType(true);
    try {
      return trackStream(await original.call(self, constraints));
    } catch (error) {
      if (!isSessionRefusal(error)) {
        if (open === 0) applyType(false);
        throw error;
      }
      // Something set the category back between the two lines above: once more, on purpose.
      applyType(true);
      try {
        return trackStream(await original.call(self, constraints));
      } catch (again) {
        if (open === 0) applyType(false);
        throw again;
      }
    }
  };
  try {
    Object.defineProperty(target, "getUserMedia", {
      value: wrapped,
      configurable: true,
      writable: true,
    });
  } catch {
    return false;
  }
  if (devices.getUserMedia !== wrapped) return false;
  target[WRAPPED] = true;
  return true;
}

/**
 * Set by the iPhone app's shell. The app hears at once whether a microphone is open: it outlives the page, so
 * after a reload (or iOS restarting the page) with the microphone on, it would stay in microphone mode.
 */
export function setNativeAudioSession(session: NativeAudioSession | null) {
  native = session;
  if (native && open > 0) return changed(true);
  try {
    void Promise.resolve(native?.setCapturing(false)).catch(() => {});
  } catch {
    /* the native side is a nicety */
  }
}

/**
 * What the audio session looks like now, for the calibration details Bryan screenshots: this page's
 * `navigator.audioSession.type`, whether a microphone is open, and (in the app) the native
 * AVAudioSession's category, mode, options, route and sample rate.
 */
export async function describeAudioSession(): Promise<Record<string, unknown>> {
  const details: Record<string, unknown> = {
    pageSession: pageSession()?.type ?? "none",
    microphonesOpen: open,
  };
  if (native) {
    try {
      Object.assign(details, await native.describe());
    } catch (error) {
      details.native = `unavailable (${(error as Error).message})`;
    }
  }
  return details;
}

/** Tests only. */
export function resetAudioSessionForTests() {
  open = 0;
  ownChangeAt = null;
  native = null;
  listeners.clear();
}
