import { useCallback, useEffect, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { Button } from "../../ui";
import { IS_NATIVE } from "../../platform";
import styles from "./full-page.module.css";

const c = classes(styles);

/**
 * lab.view's full page for a tool frame. The frame covers the window with the app's own Exit bar on
 * top, so it works on an iPhone (where a page can't make an element full screen) and the musician can
 * always get back. Where the browser allows it, the app also asks for real full screen to hide the
 * browser's bars; leaving that (Escape, the browser's own control) leaves full page too.
 */
export function useFullPage(title: string, tell: (fullPage: boolean) => void) {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  /** Whether full page is on, kept at once (not after a render) for the late full screen check below. */
  const onRef = useRef(false);
  const tellRef = useRef(tell);
  tellRef.current = tell;

  const leave = useCallback(() => {
    onRef.current = false;
    setOn(false);
    tellRef.current(false);
    if (
      document.fullscreenElement &&
      document.fullscreenElement === root.current
    )
      void document.exitFullscreen().catch(() => undefined);
  }, []);

  /** For the sandbox controller: the tool asked (after a press in it) to enter or leave. */
  const request = useCallback((wanted: boolean) => {
    onRef.current = wanted;
    setOn(wanted);
    const element = root.current;
    // Not in the iOS and Android apps: the web view already fills the screen, and on iOS WebKit's
    // element full screen aborts the app (it moves the web view out of its view controller).
    if (
      wanted &&
      !IS_NATIVE &&
      element?.requestFullscreen &&
      !document.fullscreenElement
    ) {
      // Allowed only while the press in the tool still counts; the cover works without it.
      void element
        .requestFullscreen({ navigationUI: "hide" })
        .catch(() => undefined);
    }
    if (!wanted && document.fullscreenElement === element)
      void document.exitFullscreen().catch(() => undefined);
    return wanted;
  }, []);

  // A full screen request still pending when the musician leaves (Escape straight after the button)
  // lands afterwards: undo it then, or the browser would stay full screen with the page back in place.
  useEffect(() => {
    const late = () => {
      if (
        !onRef.current &&
        document.fullscreenElement &&
        document.fullscreenElement === root.current
      )
        void document.exitFullscreen().catch(() => undefined);
    };
    document.addEventListener("fullscreenchange", late);
    return () => document.removeEventListener("fullscreenchange", late);
  }, []);

  useEffect(() => {
    if (!on) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    html.dataset.fullPage = "on";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") leave();
    };
    // Leaving the browser's full screen (its own Escape or swipe) ends full page as well.
    let wasFullscreen = false;
    const onFullscreen = () => {
      if (document.fullscreenElement === root.current) wasFullscreen = true;
      else if (wasFullscreen) leave();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      html.style.overflow = before;
      delete html.dataset.fullPage;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [on, leave]);

  const bar = on ? (
    <div className={c("full-page-bar")} data-testid="full-page-bar">
      <span className={c("full-page-title")}>{title}</span>
      <Button size="sm" onClick={leave} data-testid="full-page-exit">
        Exit full screen
      </Button>
    </div>
  ) : null;

  return { on, root, request, leave, bar, className: on ? c("full-page") : "" };
}
