/**
 * The lock screen, in the iPhone app (phone app plan M12; the host's `lockScreen` init field). The app keeps
 * a tool's sound playing with the screen locked, and iOS shows it on the lock screen and in Control Center
 * with a Pause button. Measured in the iOS Simulator (docs/plans/iphone-lock-screen-check.md):
 *
 * - iOS names what plays from the frame's `navigator.mediaSession.metadata`: set here to the tool's title,
 *   "Practice Lab" under it. Without it the lock screen shows no name.
 * - The lock screen's Pause doesn't call `navigator.mediaSession`'s action handlers for Web Audio: WebKit
 *   suspends the tool's audio context itself. audio-session.ts would resume it at once (it resumes a context
 *   iOS suspended), undoing the Pause. So a suspend while the page is hidden is taken as the musician's
 *   Pause and stops the tool as its Stop would (lab.clock stops, which tells the tool and the app; every
 *   note and drone ends), the way a call does (interruptions.ts).
 * - iOS also pauses the sound when headphones or AirPods go away. The app says so ("route-lost"); then the
 *   context is resumed and the sound plays on from the speaker, as with the screen on (Bryan's decision of
 *   11 December). The two can come in either order, so the decision waits a moment.
 *
 * With the screen on nothing changes: a suspend is resumed, as before. The action handlers are set too, in
 * case a later WebKit calls them. Tests drive it with stand-ins.
 */

/** How long a "route-lost" before or after a suspend makes it the headphones rather than a Pause. */
export const ROUTE_LOST_WINDOW_MS = 1500;
/** How long the decision waits for a "route-lost" that comes after the suspend. */
export const DECIDE_AFTER_MS = 600;

interface MediaSessionLike {
  metadata: unknown;
  setActionHandler(action: string, handler: (() => void) | null): void;
}

export interface LockScreenSources {
  /** The tool's title, shown on the lock screen. */
  title: string;
  onInput: (listener: (event: { kind: string }) => void) => void;
  session: {
    onSuspended(check: () => boolean): void;
    resume(): void;
  };
  clock: { readonly running: boolean; stop(): void };
  sound: { stopAll(): void };
  /** The frame's `navigator.mediaSession`, if it has one. */
  mediaSession?: () => MediaSessionLike | undefined;
  /** `new MediaMetadata(init)`, where there is one. */
  metadata?: (init: { title: string; artist: string }) => unknown;
  /** Whether the page is hidden (the screen locked, or another app in front). */
  hidden?: () => boolean;
  now?: () => number;
  setTimeout?: (callback: () => void, ms: number) => unknown;
}

export function connectLockScreen(sources: LockScreenSources) {
  const now = sources.now ?? (() => performance.now());
  const later =
    sources.setTimeout ??
    ((callback: () => void, ms: number) => globalThis.setTimeout(callback, ms));
  const hidden =
    sources.hidden ??
    (() =>
      typeof document !== "undefined" && document.visibilityState === "hidden");
  let routeLostAt = -Infinity;
  let deciding = false;

  const stop = () => {
    if (sources.clock.running) sources.clock.stop();
    sources.sound.stopAll();
  };
  const headphones = () => now() - routeLostAt < ROUTE_LOST_WINDOW_MS;

  showName(sources, stop);

  sources.onInput((event) => {
    if (event.kind === "route-lost") routeLostAt = now();
  });

  sources.session.onSuspended(() => {
    if (!hidden() || headphones()) return false;
    if (deciding) return true;
    deciding = true;
    later(() => {
      deciding = false;
      if (headphones()) sources.session.resume();
      else stop();
    }, DECIDE_AFTER_MS);
    return true;
  });
}

/** The tool's name on the lock screen, and Pause and Stop handlers. Never throws. */
function showName(sources: LockScreenSources, stop: () => void) {
  try {
    const session =
      sources.mediaSession?.() ??
      (
        globalThis.navigator as
          | (Navigator & { mediaSession?: MediaSessionLike })
          | undefined
      )?.mediaSession;
    if (!session) return;
    const metadata =
      sources.metadata ??
      ((init: { title: string; artist: string }) => {
        const Metadata = (
          globalThis as { MediaMetadata?: new (init: object) => unknown }
        ).MediaMetadata;
        return Metadata ? new Metadata(init) : undefined;
      });
    const value = metadata({ title: sources.title, artist: "Practice Lab" });
    if (value !== undefined) session.metadata = value;
    for (const action of ["pause", "stop"]) {
      try {
        session.setActionHandler(action, stop);
      } catch {
        /* an action this browser doesn't know */
      }
    }
  } catch {
    /* never block the tool on this */
  }
}
