import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { classes } from "../app/interaction/classes";
import { useMenuKeys } from "../app/interaction/menu-keys";
import { Popover } from "../app/interaction/Popover";
import styles from "./Menu.module.css";

const c = classes(styles);

/**
 * A small pop-up menu: a button that opens a list of actions, closing on a choice, Escape or a click
 * elsewhere. Items are <MenuItem>s (and optional <MenuHeading>s).
 */
export function Menu({
  label,
  ariaLabel,
  className = "",
  variant = "ghost",
  align = "right",
  testId,
  children,
}: {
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
  const list = useRef<HTMLDivElement>(null);
  const onKeyDown = useMenuKeys(list, open);

  // Open towards whichever side has room, so a menu at the screen's edge stays on screen.
  useLayoutEffect(() => {
    if (!open) {
      setSide(align);
      return;
    }
    const box = list.current?.getBoundingClientRect();
    if (!box) return;
    if (box.left < 8) setSide("left");
    else if (box.right > window.innerWidth - 8) setSide("right");
  }, [open, align]);

  return (
    <Popover
      className={c(`pop-menu${variant === "add" ? " wide" : ""} ${className}`)}
      open={open}
      onDismiss={() => setOpen(false)}
    >
      <button
        type="button"
        className={c(`pop-menu-button ${variant}`)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid={testId}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </button>
      {open && (
        <div
          ref={list}
          className={c(`pop-surface pop-menu-list ${side}`)}
          role="menu"
          aria-label={ariaLabel}
          onKeyDown={onKeyDown}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("[role=menuitem]"))
              setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </Popover>
  );
}

export function MenuItem({
  onSelect,
  danger,
  disabled,
  testId,
  children,
}: {
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={c(danger ? "danger-text" : undefined)}
      disabled={disabled}
      data-testid={testId}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}

export function MenuHeading({ children }: { children: ReactNode }) {
  return (
    <p className={c("pop-menu-heading")} role="presentation">
      {children}
    </p>
  );
}
