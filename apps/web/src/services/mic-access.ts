import { IS_NATIVE } from "../platform";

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
export const APP_MIC_SETTING = "Settings › Practice Lab › Microphone";

export type MicProblemKind =
  /** The musician (or the phone) said no: only the settings turn it back on. */
  | "blocked"
  | "missing"
  | "busy"
  | "unavailable"
  /** This browser or web view has no getUserMedia at all. */
  | "unsupported"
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
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotFoundError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  if (name === "OverconstrainedError") return "unavailable";
  if (name === "NotSupportedError") return "unsupported";
  return "other";
}

/** How to turn the microphone back on, for this build. */
export function micBlockedText(native = IS_NATIVE): string {
  return native
    ? `Practice Lab doesn't have permission to use the microphone. Turn it on in ${APP_MIC_SETTING}, then try again.`
    : "Microphone access was blocked. To turn it back on, open the site settings (the icon left of the address) and allow the microphone, then try again.";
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
      return {
        kind,
        text: "That microphone isn't available. Choose another one and try again.",
      };
    case "unsupported":
      return {
        kind,
        text: native
          ? "The microphone can't be used on this device."
          : "This browser can't use the microphone here. Open the page in Safari, Chrome or Firefox and try again.",
      };
    default:
      return {
        kind,
        text: error instanceof Error ? error.message : String(error),
      };
  }
}

/**
 * Whether the error is a permission refusal. Tools and the looper stop retrying on one: asking again
 * can't help until the musician changes the setting.
 */
export function isMicBlocked(error: unknown): boolean {
  return micProblemKind(error) === "blocked";
}
