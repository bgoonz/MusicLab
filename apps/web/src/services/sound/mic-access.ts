import { IS_NATIVE } from "../../platform";
import { isSessionRefusal } from "./audio-session";
import { msg, t } from "../../i18n";

/**
 * What to tell the musician when the microphone can't be opened, in one place for tools, the looper,
 * the record-input picker and live lessons.
 *
 * The website and the iOS and Android apps differ only in where the switch is: a browser keeps it in
 * the site settings, the app in the phone's Settings (iOS asks once; after a "Don't Allow" only
 * Settings → Practice Lab → Microphone turns it back on). The app can open that page for them
 * (`openAppSettings` in native/app-settings.ts).
 */

/** Where the app's microphone switch is, as the phone names it. */
export const APP_MIC_SETTING = msg("Settings › Practice Lab › Microphone");

export type MicProblemKind =
  /** The musician (or the phone) said no: only the settings turn it back on. */
  | "blocked"
  | "missing"
  | "busy"
  | "unavailable"
  /** This browser or web view has no getUserMedia at all. */
  | "unsupported"
  /**
   * The page's audio session was set to playback only ("AudioSession category is not compatible
   * with audio capture"). services/sound/audio-session.ts switches it before every open, so this should
   * not reach anyone; if it does, starting over resets it.
   */
  | "session"
  | "other";

export interface MicProblem {
  kind: MicProblemKind;
  /** One or two sentences that say what to do. */
  text: string;
}

/** The DOMException name of a failed getUserMedia, if it has one. */
function errorName(error: unknown): string {
  return String((error as { name?: unknown } | null)?.name ?? "");
}

/** The kind of failure, from the error getUserMedia threw. */
export function micProblemKind(error: unknown): MicProblemKind {
  const name = errorName(error);
  // Before the name: WebKit reports it as an InvalidStateError on some versions, NotAllowedError on others.
  if (isSessionRefusal(error)) return "session";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotFoundError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  if (name === "OverconstrainedError") return "unavailable";
  if (name === "NotSupportedError") return "unsupported";
  return "other";
}

/** The same words in the app's language, for what's drawn on screen (the tool itself gets micBlockedText). */
export function micBlockedNote(native = IS_NATIVE): string {
  return native
    ? t(
        "Practice Lab doesn't have permission to use the microphone. Turn it on in {setting}, then try again.",
        { setting: t(APP_MIC_SETTING) },
      )
    : t(
        "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again. If it's already allowed there, allow this browser to use the microphone in your device's own settings too.",
      );
}

/** How to turn the microphone back on, for this build. */
export function micBlockedText(native = IS_NATIVE): string {
  return native
    ? `Practice Lab doesn't have permission to use the microphone. Turn it on in ${APP_MIC_SETTING}, then try again.`
    : "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again. If it's already allowed there, allow this browser to use the microphone in your device's own settings too.";
}

/** Plain words for a failed microphone open. */
export function micProblem(error: unknown, native = IS_NATIVE): MicProblem {
  const kind = micProblemKind(error);
  switch (kind) {
    case "blocked":
      return { kind, text: micBlockedText(native) };
    case "missing":
      return {
        kind,
        text: "No microphone was found. Connect one and try again.",
      };
    case "busy":
      return {
        kind,
        text: native
          ? "The microphone is in use by another app or a call. Finish the call or close that app, then try again."
          : "The microphone is in use by another app. Close that app (or a call) and try again.",
      };
    case "unavailable":
      // The chosen input (an exact deviceId) is gone, or it can't do what was asked of it.
      return {
        kind,
        text: "The chosen input isn't connected any more. Choose another input (or the built-in microphone) and try again.",
      };
    case "unsupported":
      return {
        kind,
        text: native
          ? "This version of iOS can't give Practice Lab the microphone. Update it in Settings › General › Software Update, then try again."
          : "This browser can't use the microphone here. Open the page in Safari, Chrome or Firefox and try again.",
      };
    case "session":
      return {
        kind,
        text: native
          ? "The microphone couldn't start because the phone's sound was set for playback only. Close Practice Lab (swipe it away), open it again and try again."
          : "The microphone couldn't start because the page's sound was set for playback only. Reload the page and try again.",
      };
    default: {
      const detail = errorDetail(error);
      return {
        kind,
        text: native
          ? `The microphone didn't start${detail}. Close other apps that use it, then try again; if it keeps happening, restart Practice Lab.`
          : `The microphone didn't start${detail}. Close other apps or tabs that use it, then try again; if it keeps happening, reload the page.`,
      };
    }
  }
}

/** The browser's own words, in brackets, for the rare failure the kinds above don't cover. */
function errorDetail(error: unknown): string {
  const raw = (
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : ""
  )
    .trim()
    .replace(/\.+$/, "");
  return raw ? ` (${raw.slice(0, 160)})` : "";
}

/**
 * Whether the error is a permission refusal. Tools and the looper stop retrying on one: asking again
 * can't help until the musician changes the setting.
 */
export function isMicBlocked(error: unknown): boolean {
  return micProblemKind(error) === "blocked";
}
