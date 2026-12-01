import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { classes } from "../app/classes";
import styles from "./Menu.module.css";

const c = classes(styles);

/**
 * A small pop-up menu: a button that opens a list of actions, closing on a choice, Escape or a click
 * elsewhere. Items are <MenuItem>s (and optional <MenuHeading>s).
 */
export function Menu({ label, ariaLabel, className = "", variant = "ghost", align = "right", testId, children }: {
  label: ReactNode;
  ariaLabel: string;
  className?: string;
  /** "ghost": a quiet ⋯ button; "add": a full-width dashed button. */
  variant?: "ghost" | "add";
  /** Which edge of the button the list lines up with. */
  align?: "left" | "right";
  testId?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState(align);
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Open towards whichever side has room, so a menu at the screen's edge stays on screen.
  useLayoutEffect(() => {
    if (!open) { setSide(align); return; }
    const box = list.current?.getBoundingClientRect();
    if (!box) return;
    if (box.left < 8) setSide("left");
    else if (box.right > window.innerWidth - 8) setSide("right");
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className={c(`pop-menu${variant === "add" ? " wide" : ""} ${className}`)} ref={ref}>
      <button type="button" className={c(`pop-menu-button ${variant}`)} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={open} data-testid={testId} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && (
        <div ref={list} className={c(`pop-menu-list ${side}`)} role="menu" onClick={(event) => { if ((event.target as HTMLElement).closest("[role=menuitem]")) setOpen(false); }}>
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onSelect, danger, disabled, testId, children }: { onSelect: () => void; danger?: boolean; disabled?: boolean; testId?: string; children: ReactNode }) {
  return <button type="button" role="menuitem" className={c(danger ? "danger-text" : undefined)} disabled={disabled} data-testid={testId} onClick={onSelect}>{children}</button>;
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return <p className={c("pop-menu-heading")} role="presentation">{children}</p>;
}
