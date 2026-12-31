import { Fragment, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Popover } from "../app/interaction/Popover";
import { classes } from "../app/interaction/classes";
import { Button } from "../ui";
import { TOOL_BAR_BUTTON, TOOL_BAR_LABEL } from "../sandbox/tool-view/tool-bar";
import { t } from "../i18n";
import { menuStep, type ToolCommand } from "./commands";
import styles from "./ToolMenu.module.css";

const c = classes(styles);

/**
 * The ⋯ at the end of a tool's bar: every command that isn't in the bar itself, in one fixed order
 * (commands.ts), Delete last and apart. Closes on a choice, Escape (focus goes back to ⋯) or a press
 * elsewhere, as every overlay does (interaction standard rule 8). Opening it focuses its first command, and
 * the arrow keys, Home and End move through them, as a screen reader says of a menu.
 */
export function ToolMenu({ commands }: { commands: readonly ToolCommand[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  /** The commands that can be chosen now: not greyed out, nor hidden on this width of screen. */
  const items = () =>
    [
      ...(list.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? []),
    ].filter((item) => item.getClientRects().length > 0);
  useEffect(() => {
    if (open) items()[0]?.focus({ preventScroll: true });
  }, [open]);
  if (commands.length === 0) return null;

  function choose(command: ToolCommand) {
    setOpen(false);
    if (command.onSelect) command.onSelect();
    else if (command.to) void navigate(command.to);
    else if (command.href) window.open(command.href, "_blank", "noopener");
  }

  return (
    <Popover
      className={c("tool-menu")}
      open={open}
      onDismiss={() => setOpen(false)}
      closeOnEscape={false}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <Button
        ref={button}
        size="sm"
        className={TOOL_BAR_BUTTON}
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="tool-menu"
        onClick={() => setOpen((was) => !was)}
        icon={
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.75" />
            <circle cx="12" cy="12" r="1.75" />
            <circle cx="19" cy="12" r="1.75" />
          </svg>
        }
      >
        <span className={TOOL_BAR_LABEL}>{t("More")}</span>
      </Button>
      {open && (
        <div
          ref={list}
          onKeyDown={(event) => {
            const all = items();
            const at = all.indexOf(document.activeElement as HTMLButtonElement);
            const to = menuStep(event.key, at, all.length);
            if (to === null) return;
            event.preventDefault();
            all[to]?.focus();
          }}
          className={c("tool-menu-list pop-surface")}
          role="menu"
          aria-label={t("More actions")}
          data-testid="tool-menu-list"
        >
          {commands.map((command, index) => (
            <Fragment key={`${command.slot}:${command.label}`}>
              {/* Delete stands apart from the rest. */}
              {command.slot === "delete" &&
                index > 0 &&
                commands[index - 1]!.slot !== "delete" && (
                  <hr className={c("tool-menu-rule")} />
                )}
              <button
                type="button"
                role="menuitem"
                className={[
                  c(command.danger && "danger"),
                  command.phoneOnly && "phone-only",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={command.disabled}
                data-testid={command.testId}
                data-slot={command.slot}
                onClick={() => choose(command)}
              >
                {command.label}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </Popover>
  );
}
