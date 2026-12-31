import { isEnter } from "@practice-lab/protocol";
import { useState } from "react";
import { tn } from "../i18n";
import { routineMinutes } from "../services/practice/calendar/calendar";
import { type RoutineRecord } from "../services/practice/routines/routines";
import { MenuItem } from "./Menu";
import { classes } from "../app/interaction/classes";
import styles from "./CalendarPage.module.css";

const c = classes(styles);

/** The "+ Add" list: type part of a routine's name to narrow it, Enter adds the first match. */
export function RoutinePicker({
  routines,
  weekday,
  onPick,
}: {
  routines: RoutineRecord[];
  weekday: string;
  onPick: (routineId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = routines.filter((r) =>
    words.every((w) => r.title.toLowerCase().includes(w)),
  );
  return (
    <>
      {routines.length > 3 && (
        <input
          type="search"
          className={c("picker-search")}
          placeholder="Find a routine…"
          aria-label={`Find a routine to add on ${weekday}`}
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (isEnter(event) && matches.length) {
              event.preventDefault();
              // Choose the first match the way a click does: it adds the routine and closes the menu.
              (
                event.currentTarget
                  .closest("[role=menu]")
                  ?.querySelector("[role=menuitem]") as HTMLElement | null
              )?.click();
            }
          }}
        />
      )}
      {matches.map((r) => (
        <MenuItem key={r.id} onSelect={() => onPick(r.id)}>
          {r.title} · {routineMinutes(r)} min
        </MenuItem>
      ))}
      {/* Always here, so a screen reader says what a search finds. */}
      <p
        aria-live="polite"
        className={matches.length ? "sr-only" : c("picker-empty")}
      >
        {!matches.length
          ? `No routine called “${query}”.`
          : words.length > 0 &&
            tn(matches.length, "{count} routine", "{count} routines")}
      </p>
    </>
  );
}
