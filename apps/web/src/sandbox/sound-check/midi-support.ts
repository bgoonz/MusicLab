import { IS_NATIVE } from "../../platform";

/**
 * Whether this is an iPhone or iPad, where every browser is WebKit (iPadOS says it's a Mac, but a Mac
 * has no touch screen).
 */
export function isAppleMobile(
  nav:
    | Pick<Navigator, "userAgent" | "maxTouchPoints">
    | undefined = typeof navigator === "undefined" ? undefined : navigator,
): boolean {
  if (!nav) return false;
  return (
    /iPhone|iPad|iPod/.test(nav.userAgent) ||
    (/Macintosh/.test(nav.userAgent) && (nav.maxTouchPoints ?? 0) > 1)
  );
}

/** Whether this is an Android phone or tablet. */
export function isAndroid(
  nav: Pick<Navigator, "userAgent"> | undefined = typeof navigator ===
  "undefined"
    ? undefined
    : navigator,
): boolean {
  return /Android/.test(nav?.userAgent ?? "");
}

/**
 * What a musician reads when this browser has no MIDI: true for where they are (no browser on an
 * iPhone or iPad has it, so "try Chrome" would send them to another WebKit browser), and what to do. On
 * Android the app has none, but Chrome does.
 */
export function midiUnsupportedText(
  native = IS_NATIVE,
  appleMobile = isAppleMobile(),
  android = isAndroid(),
): string {
  if (native && android)
    return "MIDI keyboards can't connect in the Android app. To play with one, open practicelabmusic.com in Chrome.";
  if (native || appleMobile)
    return "MIDI keyboards can't connect on iPhone or iPad. To play with one, open practicelabmusic.com in Chrome or Edge on a computer.";
  return "This browser can't connect to MIDI keyboards. Open this page in Chrome or Edge to use one.";
}
