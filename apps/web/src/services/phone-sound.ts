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
import { ownSessionChangeAt } from "./audio-session";
import { msg } from "../i18n";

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

/**
 * An "interruption began" this soon (ms) after the page itself changed the audio session (asked for, opened
 * or closed a microphone; services/audio-session.ts) is iOS answering that change, not a call. TestFlight
 * 1.0.1 (37): the Looper's Overdub opens the microphone, the app switches to play-and-record, iOS posts
 * "began" for it, and the tool stopped "because the phone needed the sound" with nothing on the phone.
 * The native switch runs on its own queue and settles within a few hundred ms; a real call, Siri or alarm
 * in the same two seconds as the musician's own tap is rare, and the sound comes back when it ends.
 */
export const OWN_CHANGE_MS = 2000;

/**
 * Whether this event should stop a playing tool: the phone took the sound, not a trip to the background,
 * and not iOS answering the page's own change of the audio session. `ownChangeAt` and `now` are
 * performance.now() ms (for tests; they default to the page's own).
 */
export function stopsTheTool(
  event: PhoneSoundEvent,
  ownChangeAt: number | null = ownSessionChangeAt(),
  now: number = globalThis.performance?.now?.() ?? Date.now(),
): boolean {
  if (event.kind !== "interruption" || !event.began || event.suspended)
    return false;
  return ownChangeAt === null || now - ownChangeAt > OWN_CHANGE_MS;
}

/** The note a tool stopped this way shows. iOS doesn't say what took the sound, so it names the usual ones. */
export const INTERRUPTED_NOTE = msg(
  "Stopped because the phone needed the sound (a call, Siri or an alarm). Start again when you're ready.",
);

let lockScreen = false;

/**
 * The iPhone app plays a tool's sound on with the screen locked or another app in front, and shows it on the
 * lock screen (phone app plan M12; native/shell.ts turns it on). Never on the website or Android.
 */
export function setLockScreenSound(on: boolean) {
  lockScreen = on;
}

/** Whether tools play on in the background here (the iPhone app since M12). */
export function lockScreenSound(): boolean {
  return lockScreen;
}

/**
 * The note a tool that listens while it plays shows after it was stopped because the app left the screen:
 * the app plays on in the background but never listens there (phone app plan M12).
 */
export const LEFT_SCREEN_NOTE = msg(
  "Stopped when Practice Lab left the screen: it doesn't listen in the background. Start again when you're ready.",
);

/**
 * When a player's pause counts as the phone's doing. WebKit on iOS can pause a playing audio or video
 * element when headphones go away (the app's own media player, a video), as Safari does. Its pause and
 * the phone's notice can arrive in either order, but close together: the pause up to this long before
 * the notice...
 */
export const ROUTE_PAUSE_BEFORE_MS = 250;
/** ...or up to this long after it. */
export const ROUTE_PAUSE_AFTER_MS = 1500;
/**
 * A pause this close to one the app asked for itself (the musician's Pause, the tool, a take, the phone
 * stopping the tool, a passage ending) is that one, and never played on.
 */
export const OWN_PAUSE_MS = 1500;

/**
 * Whether a player that paused at `pausedAt` was paused by headphones going away at `lostAt`, so it
 * should play on, on the speaker. `ownPauseAt` is when the app last paused it on purpose. All are
 * `performance.now()` times, null when it hasn't happened. Wrong one way, the sound stops; wrong the
 * other, it starts out loud on the speaker, so anything doubtful counts as not.
 */
export function pausedByRouteLoss(times: {
  pausedAt: number | null;
  lostAt: number | null;
  ownPauseAt: number | null;
}): boolean {
  const { pausedAt, lostAt, ownPauseAt } = times;
  if (pausedAt === null || lostAt === null) return false;
  if (ownPauseAt !== null && Math.abs(pausedAt - ownPauseAt) <= OWN_PAUSE_MS)
    return false;
  const after = pausedAt - lostAt;
  return after >= -ROUTE_PAUSE_BEFORE_MS && after <= ROUTE_PAUSE_AFTER_MS;
}
