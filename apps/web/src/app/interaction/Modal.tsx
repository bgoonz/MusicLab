import {
  useLayoutEffect,
  useRef,
  type DialogHTMLAttributes,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { coverPage } from "./cover";

/** True when a pointer event on a <dialog> landed on its backdrop, outside the dialog's box. */
function onBackdrop(
  event: MouseEvent<HTMLDialogElement> | PointerEvent<HTMLDialogElement>,
): boolean {
  if (event.target !== event.currentTarget) return false;
  const { left, top, right, bottom } =
    event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < left ||
    event.clientX >= right ||
    event.clientY < top ||
    event.clientY >= bottom
  );
}

export type ModalProps = Omit<
  DialogHTMLAttributes<HTMLDialogElement>,
  "open" | "onClose" | "onCancel"
> & {
  /** Called on a click outside the dialog, on Escape, and whenever the dialog's own buttons call it. */
  onClose: () => void;
};

/**
 * A modal dialog: a native <dialog> opened with showModal() while it's mounted, so it sits above the
 * page with a backdrop and keeps focus inside. A click on the backdrop or Escape calls onClose; render
 * it only while it should be open. Style the backdrop with `.your-class::backdrop`.
 *
 * {open && <Modal className={c("confirm-dialog")} aria-labelledby="title" onClose={() => setOpen(false)}>…</Modal>}
 */
export function Modal({
  onClose,
  onPointerDown,
  onClick,
  children,
  ...rest
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Only a press that starts on the backdrop closes it, so selecting text inside and letting go outside doesn't.
  const pressedBackdrop = useRef(false);

  // A layout effect, so the dialog opens before the first paint and never shows inline in the page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Nothing behind it can be pressed: an Undo for something done in here is drawn in here.
    const uncover = coverPage(dialog);
    return () => {
      uncover();
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      {...rest}
      onPointerDown={(event) => {
        pressedBackdrop.current = onBackdrop(event);
        onPointerDown?.(event);
      }}
      onClick={(event) => {
        onClick?.(event);
        // detail 0 is a click made with the keyboard (Enter or Space on a button), which is never the backdrop.
        const outside =
          pressedBackdrop.current && event.detail !== 0 && onBackdrop(event);
        pressedBackdrop.current = false;
        if (outside) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
