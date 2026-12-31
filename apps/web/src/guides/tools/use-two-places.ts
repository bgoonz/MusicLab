import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
} from "react";
import { nextPlace, type Place } from "./two-places";

/** Something over the page or going on in the tool that a move could disturb (ToolFrame marks the tool's own). */
const isBusy = (stage: Element) =>
  Boolean(
    document.fullscreenElement ||
    document.querySelector("dialog[open]") ||
    stage.querySelector("[data-swipe-blocked]"),
  );

/** The page keeps what's on screen still when something above it changes height; Safari may leave that to us. */
const pageHoldsStill = () => CSS.supports("overflow-anchor", "auto");

/**
 * Moves a guide's one running tool between the place at the top and the place below the guide (two-places.ts).
 * The tool is a child of the page's grid and only its row changes, so its frame is never taken out of the document,
 * which would restart it: settings, sound and a take in progress carry on. Both places keep the tool's height.
 */
export function useTwoPlaces() {
  const page = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place>("top");

  const settle = useCallback(() => {
    const [first, second, tool] = [top.current, below.current, stage.current];
    if (!first || !second || !tool) return;
    setPlace((now) =>
      nextPlace(now, {
        top: first.getBoundingClientRect(),
        below: second.getBoundingClientRect(),
        height: window.innerHeight,
        busy: isBusy(tool),
      }),
    );
  }, []);

  useLayoutEffect(() => {
    const tool = stage.current;
    if (!tool) return;
    let height = 0;
    const keepHeight = () => {
      // Full screen has its own height, the window's: the page behind keeps the tool's.
      if (tool.querySelector("[data-full-page]")) return;
      const next = tool.offsetHeight;
      if (next === height) return;
      const above =
        height > 0 && (top.current?.getBoundingClientRect().bottom ?? 0) < 0;
      page.current?.style.setProperty("--tool-height", `${next}px`);
      if (above && !pageHoldsStill()) window.scrollBy(0, next - height);
      height = next;
    };
    keepHeight();
    settle();
    const resized = new ResizeObserver(() => {
      keepHeight();
      settle();
    });
    resized.observe(tool);
    // A panel closed or a recording over: the tool may be due elsewhere by now.
    const freed = new MutationObserver(settle);
    freed.observe(tool, {
      subtree: true,
      attributeFilter: ["data-swipe-blocked"],
    });
    return () => {
      resized.disconnect();
      freed.disconnect();
    };
  }, [settle]);

  useEffect(() => {
    window.addEventListener("scroll", settle, { passive: true });
    window.addEventListener("resize", settle);
    return () => {
      window.removeEventListener("scroll", settle);
      window.removeEventListener("resize", settle);
    };
  }, [settle]);

  return { page, top, stage, below, place };
}

/**
 * Tab follows what the page shows, not where the tool sits in the document: with the tool below the guide, Tab goes
 * guide, tool, then on, and back the same way. These go on the invisible stops around it.
 */
export function useTabOrder(refs: ReturnType<typeof useTwoPlaces>) {
  const { page, stage } = refs;
  const go = (selector: string) =>
    page.current?.querySelector<HTMLElement>(selector)?.focus();
  const cameFrom = (event: FocusEvent, selector: string) =>
    event.relatedTarget instanceof Element &&
    Boolean(event.relatedTarget.closest(selector));
  return {
    /** In the lower place: into the tool, at its start from above and in its frame from below. */
    enter: (event: FocusEvent) =>
      stage.current
        ?.querySelector<HTMLElement>(
          cameFrom(event, "[data-guide-after]")
            ? "iframe"
            : "button, a[href], iframe",
        )
        ?.focus(),
    /** Backwards out of the tool: to the end of the guide's text. */
    before: () => go("[data-guide-end]"),
    /** Forwards out of the tool: to what follows it. Backwards from the guide: to the top of the page. */
    after: (event: FocusEvent) =>
      go(
        cameFrom(event, "[data-guide-text]")
          ? "[data-guide-top]"
          : "[data-guide-after]",
      ),
  };
}
