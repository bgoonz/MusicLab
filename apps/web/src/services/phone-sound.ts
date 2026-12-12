/**
 * What the iPhone does to the app's sound (phone app plan M7), passed from the native side
 * (native/audio-session.ts, AudioSessionPlugin.swift) to whatever on the page plays: ToolFrame listens.
 * On the website nothing ever reports, so nothing happens there.
 *
 * - "interruption": a call, Siri, an alarm or another app took the sound (`began`) or gave it back. iOS
 *   doesn't say which. `suspended` marks the late notice of a trip to the background, which isn't one.
 * - "route": headphones or Bluetooth went away (`lost`) or came. The sound keeps playing, moved to the
 *   phone's speaker (Bryan, 11 December, decision 2 of the plan).
 */
export type PhoneSoundEvent =
  | { kind: "interruption"; began: boolean; suspended: boolean }
  | { kind: "route"; lost: boolean };

const listeners = new Set<(event: PhoneSoundEvent) => void>();

/** Called by the native side when the phone does something to the sound. */
export function reportPhoneSound(event: PhoneSoundEvent) {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      /* one listener can't stop the others */
    }
  }
}

/** Hear what the phone does to the sound. Returns an unsubscribe function. */
export function onPhoneSound(listener: (event: PhoneSoundEvent) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether this event should stop a playing tool: the phone took the sound, not a trip to the background. */
export function stopsTheTool(event: PhoneSoundEvent): boolean {
  return event.kind === "interruption" && event.began && !event.suspended;
}

/** The note a tool stopped this way shows. iOS doesn't say what took the sound, so it names the usual ones. */
export const INTERRUPTED_NOTE =
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.";

/**
 * How far apart a player pausing and headphones going away may be for the pause to count as the phone's
 * doing. WebKit on iOS can pause a playing audio or video element when headphones go away (the app's own
 * media player, a video), as Safari does, and the two notices may arrive in either order.
 */
export const ROUTE_PAUSE_WINDOW_MS = 1500;

/**
 * Whether a player that paused at `pausedAt` was paused by headphones going away at `lostAt` (both
 * `performance.now()` times, null when it hasn't happened), so it should play on.
 */
export function pausedByRouteLoss(
  pausedAt: number | null,
  lostAt: number | null,
  windowMs = ROUTE_PAUSE_WINDOW_MS,
): boolean {
  if (pausedAt === null || lostAt === null) return false;
  return Math.abs(pausedAt - lostAt) <= windowMs;
}
