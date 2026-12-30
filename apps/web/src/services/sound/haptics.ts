/**
 * Taps you can feel (phone app plan M9), for the app's own controls only and never on every button:
 *
 * - "tab": the tab bar (a light tap; native/shell.ts).
 * - "switch": a setting turned on or off (Settings).
 * - "done": a routine's step done (PlayRoutinePage).
 * - "warning": a destructive action confirmed (ConfirmDialog).
 * - "failed": an action that failed (native/haptics.ts hears the app's error alerts).
 *
 * The iPhone and Android app's shell installs the native side (native/haptics.ts, @capacitor/haptics)
 * with setNativeHaptics; on the website nothing is installed and feel() does nothing, and the website's
 * build carries no Capacitor code (native/shell.ts is left out of it, vite.config.ts). Never called from
 * inside a tool's frame. iOS's own System Haptics switch (Settings › Sounds & Haptics) silences all of
 * these; the web view is told of no other "reduce" setting.
 *
 * The frame wave's pulse (professional-tool.md task 2.1) will go through here too, as a kind of its own.
 */
export type Feel = "tab" | "switch" | "done" | "warning" | "failed";

let native: ((kind: Feel) => void) | null = null;

/** The app's shell installs the native taps; null takes them away again (tests). */
export function setNativeHaptics(feel: ((kind: Feel) => void) | null) {
  native = feel;
}

/** A tap you can feel, in the app; nothing on the website. Never throws. */
export function feel(kind: Feel) {
  try {
    native?.(kind);
  } catch {
    // A tap is a nicety: never let it break what the person did.
  }
}
