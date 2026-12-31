import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type MouseEvent,
  type Ref,
  type RefObject,
} from "react";

/**
 * Gives the focus back to the button that opened a pop-up, when it is inside `root`: what holds it is about to go,
 * and the focus would fall to the top of the page.
 */
export function focusOpener(
  root: Pick<HTMLElement, "contains" | "querySelector"> | null | undefined,
  focused: Element | null = document.activeElement,
) {
  if (focused && root?.contains(focused))
    root
      .querySelector<HTMLElement>("[aria-expanded]")
      ?.focus({ preventScroll: true });
}

/**
 * Calls onDismiss while `open` when the user presses anywhere outside `ref`'s element, moves into an
 * embedded frame (a practice tool) or, unless `escape` is false, presses Escape
 * (the focus then goes back to the button).
 */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: () => void,
  { escape = true } = {},
) {
  const latest = useRef(onDismiss);
  useLayoutEffect(() => {
    latest.current = onDismiss;
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target))
        latest.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      focusOpener(ref.current);
      latest.current();
    };
    // A click inside a tool's iframe never reaches this page; the page only sees focus leave for the frame.
    const onBlur = () =>
      setTimeout(() => {
        if (
          document.activeElement instanceof HTMLIFrameElement &&
          !ref.current?.contains(document.activeElement)
        )
          latest.current();
      }, 0);
    document.addEventListener("pointerdown", onDown);
    if (escape) document.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
    };
  }, [open, escape, ref]);
}

export type PopoverProps = HTMLAttributes<HTMLElement> & {
  /** Whether the pop-up part is showing; dismissal is only watched while it is. */
  open: boolean;
  /** Called on a press outside this element, or Escape. */
  onDismiss: () => void;
  /** The element to render; it should hold both the button that opens it and the pop-up. */
  as?: "div" | "aside";
  /** Set false to handle Escape yourself (to move focus back to the button, say). */
  closeOnEscape?: boolean;
  ref?: Ref<HTMLElement>;
};

/** An open one (Android's Back closes it, native/shell.ts). */
export const OPEN_POPOVER = "[data-popover-open]";

/**
 * A menu or panel that opens from a button and closes on a click anywhere else or Escape. Wrap the
 * button and the pop-up in it:
 *
 * <Popover className={c("menu")} open={open} onDismiss={() => setOpen(false)}>
 *   <button aria-expanded={open} onClick={() => setOpen(!open)}>…</button>
 *   {open && <div role="menu">…</div>}
 * </Popover>
 */
export function Popover({
  open,
  onDismiss,
  as: Tag = "div",
  closeOnEscape = true,
  ref,
  onClick,
  children,
  ...rest
}: PopoverProps) {
  const own = useRef<HTMLElement | null>(null);
  useDismiss(own, open, onDismiss, { escape: closeOnEscape });
  const setRef = useCallback(
    (element: HTMLElement | null) => {
      own.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) (ref as RefObject<HTMLElement | null>).current = element;
    },
    [ref],
  );
  return (
    <Tag
      ref={setRef}
      data-popover-open={open || undefined}
      {...rest}
      onClick={(event: MouseEvent<HTMLElement>) => {
        // A menu goes away on a choice. With a key (detail 0) the focus was on it; what the choice opens next, a
        // dialog say, still takes the focus after this.
        if (
          event.detail === 0 &&
          (event.target as Element).closest("[role=menuitem]")
        )
          focusOpener(own.current);
        onClick?.(event);
      }}
    >
      {children}
    </Tag>
  );
}
