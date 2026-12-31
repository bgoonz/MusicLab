import { useCallback, useEffect, useState, type RefObject } from "react";
import { IS_NATIVE } from "../../platform";

/**
 * Full screen for the call: the video with its controls, so mute, camera and leave stay in reach.
 *
 * Where the browser can make an element full screen (desktop browsers, iPad Safari with the webkit
 * prefix), it does, and Esc or the browser's own gesture leaves it. iPhone Safari can only make a
 * single <video> full screen, in its own player: that would hide the controls, the picture of
 * yourself and the recording notice, so there the call fills the window with CSS instead ("fill"),
 * and Esc or the exit button leaves it.
 */

type FullScreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FullScreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

export type FullScreenMode = "off" | "native" | "fill";

const fsDocument = () => document as FullScreenDocument;
const currentElement = () =>
  fsDocument().fullscreenElement ??
  fsDocument().webkitFullscreenElement ??
  null;

/**
 * Whether this browser can make an element (not only a video) full screen. Never in the iOS and
 * Android apps: the web view already fills the screen, and on iOS WebKit's element full screen
 * aborts the app (it moves the web view out of the view controller that owns it).
 */
export function canFullScreenElement(native = IS_NATIVE): boolean {
  if (native) return false;
  const doc = fsDocument();
  return Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
}

export function useFullScreen(ref: RefObject<HTMLElement | null>) {
  const [mode, setMode] = useState<FullScreenMode>("off");

  // Follow the browser: Esc, the browser's own exit, or another element taking over.
  useEffect(() => {
    const onChange = () =>
      setMode((now) =>
        currentElement() && currentElement() === ref.current
          ? "native"
          : now === "native"
            ? "off"
            : now,
      );
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, [ref]);

  // The CSS version: Esc leaves it, and the page behind doesn't scroll.
  useEffect(() => {
    if (mode !== "fill") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMode("off");
    };
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [mode]);

  const enter = useCallback(async () => {
    const element = ref.current as FullScreenElement | null;
    if (!element) return;
    const request =
      element.requestFullscreen ?? element.webkitRequestFullscreen;
    if (canFullScreenElement() && request) {
      try {
        await request.call(element);
        setMode("native");
        return;
      } catch {
        // Refused (not from a click, or blocked by policy): fill the window instead.
      }
    }
    setMode("fill");
  }, [ref]);

  const exit = useCallback(async () => {
    const doc = fsDocument();
    if (currentElement() === ref.current) {
      const leave = doc.exitFullscreen ?? doc.webkitExitFullscreen;
      try {
        await leave?.call(doc);
      } catch {
        // Already left.
      }
    }
    setMode("off");
  }, [ref]);

  return {
    mode,
    on: mode !== "off",
    enter,
    exit,
    toggle: mode === "off" ? enter : exit,
  };
}
