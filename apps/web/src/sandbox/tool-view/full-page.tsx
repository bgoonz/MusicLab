import { useCallback, useEffect, useRef, useState } from "react";
import { classes } from "../../app/interaction/classes";
import { coverPage } from "../../app/interaction/dialogs/cover";
import { Button } from "../../ui";
import { IS_NATIVE } from "../../platform";
import { t } from "../../i18n";
import styles from "./full-page.module.css";

const c = classes(styles);

/**
 * Whether the focus went to the page behind a tool in full page. A dialog over the tool (the tuner, a question) is
 * outside it too, and keeps its focus.
 */
export function wentBehind(
  target: Pick<Element, "closest"> & EventTarget,
  cover: { contains(node: unknown): boolean },
): boolean {
  return !cover.contains(target) && !target.closest("dialog");
}

/** Whether an Escape was already used, or closes a dialog over the tool (the tuner, a question) instead. */
export function forDialog(
  event: Pick<KeyboardEvent, "defaultPrevented">,
  cover: unknown,
  page: Pick<Document, "querySelectorAll"> = document,
): boolean {
  return (
    event.defaultPrevented ||
    [...page.querySelectorAll("dialog[open]")].some(
      (dialog) => !dialog.contains(cover as Node | null),
    )
  );
}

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
    const uncover = root.current ? coverPage(root.current) : null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !forDialog(event, root.current)) leave();
    };
    // Leaving the browser's full screen (its own Escape or swipe) ends full page as well.
    let wasFullscreen = false;
    const onFullscreen = () => {
      if (document.fullscreenElement === root.current) wasFullscreen = true;
      else if (wasFullscreen) leave();
    };
    // The page is still there behind the tool: Tab past the tool's end comes round to Exit full screen, not to
    // links nobody sees.
    const onFocus = (event: FocusEvent) => {
      if (
        root.current &&
        event.target instanceof Element &&
        wentBehind(event.target, root.current)
      )
        root.current
          .querySelector<HTMLElement>('[data-testid="full-page-exit"]')
          ?.focus();
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      html.style.overflow = before;
      delete html.dataset.fullPage;
      uncover?.();
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [on, leave]);

  const bar = on ? (
    <div className={c("full-page-bar")} data-testid="full-page-bar">
      <span className={c("full-page-title")}>{title}</span>
      <Button size="sm" onClick={leave} data-testid="full-page-exit">
        {t("Exit full screen")}
      </Button>
    </div>
  ) : null;

  return { on, root, request, leave, bar, className: on ? c("full-page") : "" };
}
