import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  LONG_DAY_MINUTES,
  addSlot,
  replaceSlot,
  routineMinutes,
  type CalendarDay,
} from "../services/calendar";
import { type RoutineRecord, type SessionRecord } from "../services/routines";
import { ROUTINE_TYPE, SLOT_TYPE } from "./drag";
import { Menu, MenuHeading, MenuItem } from "./Menu";
import { classes } from "../app/classes";
import { t } from "../i18n";
import { Icon } from "../app/icons";
import { Button, ButtonLink } from "../ui";
import styles from "./CalendarPage.module.css";
import { label, TOUCH } from "./shared";
import { RoutinePicker } from "./RoutinePicker";

const c = classes(styles);

interface DayCardProps {
  date: string;
  today: string;
  day: CalendarDay;
  weekDates: string[];
  routines: RoutineRecord[];
  routineById: Map<string, RoutineRecord>;
  sessions: SessionRecord[];
  onChange: (change: (day: CalendarDay) => CalendarDay) => void;
  /** Take a planned routine off this day (with an Undo message); `index` is where it was. */
  onRemoveSlot: (routineId: string, index: number, title: string) => void;
  onMove: (routineId: string, to: string) => void;
  /** A routine dragged here from another day. */
  onMoveHere: (routineId: string, from: string) => void;
  /** A routine dragged here from the tray. */
  onAddHere: (routineId: string) => void;
  /** Something was dragged over a day that can't take it (a past day). */
  onRefused: () => void;
}

export function DayCard({
  date,
  today,
  day,
  weekDates: dates,
  routines,
  routineById,
  sessions,
  onChange,
  onRemoveSlot,
  onMove,
  onMoveHere,
  onAddHere,
  onRefused,
}: DayCardProps) {
  const [over, setOver] = useState(false);
  const firstIndex = (routineId: string) =>
    day.slots.findIndex((slot) => slot.routineId === routineId);
  const [note, setNote] = useState(day.note);
  const [editingNote, setEditingNote] = useState(false);
  useEffect(() => setNote(day.note), [day.note]);
  // "Edit note" on a day that has one: its box is there already, so autoFocus wouldn't reach it.
  const noteBox = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (editingNote) noteBox.current?.focus();
  }, [editingNote]);
  const past = date < today;
  const weekday = label(date, { weekday: "long" });
  const minutes = day.slots.reduce(
    (sum, slot) => sum + routineMinutes(routineById.get(slot.routineId)),
    0,
  );
  const doneRoutines = new Set(sessions.map((s) => s.routineId));
  const unplanned = sessions.filter(
    (s) => !day.slots.some((slot) => slot.routineId === s.routineId),
  );
  const ours = (event: DragEvent) =>
    event.dataTransfer.types.includes(ROUTINE_TYPE) ||
    event.dataTransfer.types.includes(SLOT_TYPE);
  // Past days can't be planned.
  const accepts = (event: DragEvent) => !past && ours(event);
  // Routines move only to today or later, like dragging.
  const moveTargets = dates.filter((d) => d !== date && d >= today);
  const empty = !day.slots.length && !unplanned.length;
  const saveNote = () => {
    setEditingNote(false);
    if (note !== day.note) onChange((d) => ({ ...d, note }));
  };

  return (
    <section
      className={c(
        `day-card${date === today ? " today" : ""}${past ? " past" : ""}${day.rest ? " rest" : ""}${over ? " drop" : ""}`,
      )}
      aria-label={label(date, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })}
      data-testid={`day-${date}`}
      onDragEnter={(event) => {
        if (accepts(event)) {
          event.preventDefault();
          setOver(true);
        } else if (past && ours(event)) onRefused();
      }}
      onDragOver={(event) => {
        if (!accepts(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = event.dataTransfer.types.includes(
          ROUTINE_TYPE,
        )
          ? "copy"
          : "move";
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOver(false);
      }}
      onDrop={(event) => {
        setOver(false);
        if (!accepts(event)) return;
        event.preventDefault();
        const routineId = event.dataTransfer.getData(ROUTINE_TYPE);
        if (routineId) {
          onAddHere(routineId);
          return;
        }
        const slot = event.dataTransfer.getData(SLOT_TYPE);
        if (!slot) return;
        const { routineId: moved, from } = JSON.parse(slot) as {
          routineId: string;
          from: string;
        };
        if (from !== date) onMoveHere(moved, from);
      }}
    >
      <header className={c("day-head")}>
        <span className={c("day-weekday")}>
          {label(date, { weekday: "short" })}
        </span>
        <span className={c("day-number")}>
          {label(date, { day: "numeric" })}
        </span>
        {date === today && <span className={c("today-label")}>Today</span>}
      </header>
      <div className={c("day-body")}>
        {(day.slots.length > 0 || unplanned.length > 0) && (
          <ul className={c("slots")}>
            {day.slots.map((slot, index) => {
              const routine = routineById.get(slot.routineId);
              if (!routine && !doneRoutines.has(slot.routineId)) {
                // The routine was deleted after it was planned: say so, and offer a replacement.
                const replacements = routines.filter(
                  (r) => !day.slots.some((s) => s.routineId === r.id),
                );
                return (
                  <li
                    key={`${slot.routineId}-${index}`}
                    className={c("slot missing")}
                    data-testid="slot-missing"
                  >
                    <div className={c("slot-title")}>
                      <strong>Routine no longer available</strong>
                    </div>
                    <div className={c("slot-foot")}>
                      <span className={c("muted small")}>
                        It was deleted after it was planned.
                      </span>
                      {!past && (
                        <span className={c("slot-actions")}>
                          <Menu
                            label="Replace"
                            ariaLabel="Replace with another routine"
                            className={c("small-button")}
                          >
                            {replacements.length > 0 ? (
                              <MenuHeading>Replace with</MenuHeading>
                            ) : (
                              <MenuHeading>No other routines</MenuHeading>
                            )}
                            {replacements.map((r) => (
                              <MenuItem
                                key={r.id}
                                onSelect={() =>
                                  onChange((d) =>
                                    replaceSlot(d, slot.routineId, r.id),
                                  )
                                }
                              >
                                {r.title}
                              </MenuItem>
                            ))}
                          </Menu>
                          <Button
                            size="sm"
                            data-testid="slot-remove"
                            onClick={() =>
                              onRemoveSlot(
                                slot.routineId,
                                firstIndex(slot.routineId),
                                t("Routine no longer available"),
                              )
                            }
                          >
                            Remove
                          </Button>
                        </span>
                      )}
                    </div>
                  </li>
                );
              }
              const title = routine?.title ?? "Deleted routine";
              const done = doneRoutines.has(slot.routineId);
              const session = sessions.find(
                (s) => s.routineId === slot.routineId,
              );
              return (
                <li
                  key={`${slot.routineId}-${index}`}
                  className={c(`slot${done ? " done" : ""}`)}
                  data-testid="slot"
                  draggable={!done}
                  title={done ? undefined : "Drag to another day"}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      SLOT_TYPE,
                      JSON.stringify({ routineId: slot.routineId, from: date }),
                    );
                    event.dataTransfer.effectAllowed = "move";
                  }}
                >
                  <div className={c("slot-title")}>
                    {done && (
                      <span className={c("check")} aria-label="Done">
                        ✓
                      </span>
                    )}
                    <strong>{title}</strong>
                  </div>
                  <div className={c("slot-foot")}>
                    <span className={c("muted small")}>
                      {done
                        ? session?.drills
                            .map((d) => d.result?.summary)
                            .filter(Boolean)
                            .join(" · ") || "Practiced"
                        : `${routineMinutes(routine)} min`}
                    </span>
                    {!done && (
                      <span className={c("slot-actions")}>
                        {routine && date >= today && (
                          <ButtonLink
                            size="sm"
                            variant="primary"
                            to={`/routines/${routine.id}/play`}
                          >
                            Start
                          </ButtonLink>
                        )}
                        <Menu label="⋯" ariaLabel={`More for ${title}`}>
                          {moveTargets.length > 0 && (
                            <MenuHeading>Move to</MenuHeading>
                          )}
                          {moveTargets.map((d) => (
                            <MenuItem
                              key={d}
                              onSelect={() => onMove(slot.routineId, d)}
                            >
                              {label(d, { weekday: "long" })}
                            </MenuItem>
                          ))}
                          <MenuItem
                            danger
                            onSelect={() =>
                              onRemoveSlot(
                                slot.routineId,
                                firstIndex(slot.routineId),
                                title,
                              )
                            }
                          >
                            Remove
                          </MenuItem>
                        </Menu>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
            {unplanned.map((session) => (
              <li
                key={session.id}
                className={c("slot done")}
                data-testid="slot"
              >
                <div className={c("slot-title")}>
                  <span className={c("check")} aria-label="Done">
                    ✓
                  </span>
                  <strong>{session.routineTitle}</strong>
                </div>
                <span className={c("muted small")}>
                  Practiced{day.rest ? " on a rest day" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}

        {day.rest && (
          <p className={c("day-empty rest")}>
            <Icon name="rest" size={16} /> Rest day
          </p>
        )}
        {empty && !day.rest && (
          <p className={c("day-empty")}>
            {past
              ? "No practice"
              : TOUCH
                ? "Nothing planned yet"
                : "Drop a routine here"}
          </p>
        )}

        {(day.note || editingNote) && (
          <textarea
            ref={noteBox}
            className={c("day-note")}
            data-testid="day-note"
            rows={2}
            maxLength={500}
            placeholder="Note for this day"
            aria-label={`Note for ${weekday}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onBlur={saveNote}
          />
        )}

        {!past && !day.rest && routines.length > 0 && (
          <Menu
            label="+ Add routine"
            ariaLabel={`Add a routine on ${weekday}`}
            className={c("day-add")}
            variant="add"
            align="left"
            testId={`add-${date}`}
          >
            <RoutinePicker
              routines={routines}
              weekday={weekday}
              onPick={(id) => onChange((d) => addSlot(d, id))}
            />
          </Menu>
        )}
      </div>
      <div className={c("day-side")}>
        {minutes > 0 && (
          <span
            className={c(
              `day-minutes${minutes > LONG_DAY_MINUTES ? " long" : ""}`,
            )}
            title={
              minutes > LONG_DAY_MINUTES ? "That's a long session" : undefined
            }
          >
            {minutes} min
          </span>
        )}
        <Menu
          label="⋯"
          ariaLabel={`Options for ${weekday}`}
          className={c("day-menu")}
        >
          {!past && (
            <MenuItem
              onSelect={() => onChange((d) => ({ ...d, rest: !d.rest }))}
            >
              {day.rest ? "Not a rest day" : "Mark as rest day"}
            </MenuItem>
          )}
          <MenuItem onSelect={() => setEditingNote(true)}>
            {day.note ? "Edit note" : "Add a note"}
          </MenuItem>
        </Menu>
      </div>
    </section>
  );
}
