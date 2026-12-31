import { useState } from "react";
import { t, intlLocale } from "../i18n";
import {
  WEEKDAYS,
  addDays,
  fromDateKey,
  routineMinutes,
  toDateKey,
  weekId,
  weekStart,
  weekdayOf,
  type CalendarWeek,
  sessionsForSlots,
} from "../services/practice/calendar/calendar";
import { type RoutineRecord, type SessionRecord } from "../services/practice/routines/routines";
import { ROUTINE_TYPE } from "./drag";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { Button, Card } from "../ui";
import styles from "./CalendarPage.module.css";
import { TOUCH, label, monthFocus } from "./shared";
import { RoutineTray } from "./RoutineTray";

const c = classes(styles);

export function MonthView({
  start,
  today,
  weeks,
  byDate,
  routineById,
  onPick,
  compact = false,
  onOpenMonth,
  routines = [],
  saveState = "",
  onDropRoutine,
  onRefused,
  dragging = false,
}: {
  start: string;
  today: string;
  weeks: CalendarWeek[];
  byDate: Map<string, SessionRecord[]>;
  routineById: Map<string, RoutineRecord>;
  onPick: (date: string) => void;
  /** The small month beside the week: days only, coloured by what happened. */
  compact?: boolean;
  onOpenMonth?: () => void;
  /** The full month takes routines dragged from the tray or the cards below, like the week. */
  routines?: RoutineRecord[];
  saveState?: string;
  onDropRoutine?: (date: string, routineId: string) => void;
  /** Something was dragged over a day that can't take it. */
  onRefused?: (why: "past" | "rest") => void;
  dragging?: boolean;
}) {
  const [over, setOver] = useState<string | null>(null);
  const anchor = monthFocus(start, today);
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const lastDay = toDateKey(
    new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0),
  );
  const gridStart = weekStart(toDateKey(first));
  const cells: string[] = [];
  for (
    let d = gridStart;
    d <= lastDay || cells.length % 7 !== 0;
    d = addDays(d, 1)
  )
    cells.push(d);
  const dayOf = (date: string) =>
    weeks.find((w) => w.id === weekId(date))?.days[weekdayOf(date)];
  const month = first.getMonth();
  const monthName = first.toLocaleDateString(intlLocale(), {
    month: "long",
    year: "numeric",
  });

  const describe = (date: string) => {
    const sessionsThen = byDate.get(date) ?? [];
    const day = dayOf(date);
    const doneBy = sessionsForSlots(day?.slots ?? [], sessionsThen);
    const planned = (day?.slots ?? [])
      .filter((_, i) => !doneBy[i])
      .map((slot) => routineById.get(slot.routineId));
    return {
      sessionsThen,
      planned,
      rest: day?.rest ?? false,
      note: Boolean(day?.note),
    };
  };
  /** The routines shown in the cell, which its label would hide from a screen reader. */
  const names = (d: ReturnType<typeof describe>) => {
    const all = [
      ...d.sessionsThen.map((s) => `${s.routineTitle}, practiced`),
      ...d.planned.map((r) => r?.title ?? t("Routine no longer available")),
    ];
    return all.length ? `. ${all.join("; ")}` : "";
  };
  const aria = (date: string, d: ReturnType<typeof describe>) =>
    `${label(date, { weekday: "long", month: "long", day: "numeric" })}${date === today ? " (today)" : ""}: ${d.sessionsThen.length} practiced, ${d.planned.length} planned${d.rest ? ", rest day" : ""}${names(d)}`;

  if (compact) {
    return (
      <Card
        as="section"
        pad="lg"
        className={c("panel mini-month")}
        aria-labelledby="mini-month-title"
        data-testid="mini-month"
      >
        <div className={c("mini-head")}>
          <h2 id="mini-month-title">{monthName}</h2>
          {onOpenMonth && (
            <Button
              variant="link"
              className={c("open-month")}
              onClick={onOpenMonth}
            >
              Open month view
            </Button>
          )}
        </div>
        <div className={c("mini-grid")}>
          {WEEKDAYS.map((d, i) => (
            <span
              key={`${d}${i}`}
              className={c("mini-weekday")}
              aria-hidden="true"
            >
              {d.slice(0, 1)}
            </span>
          ))}
          {cells.map((date) => {
            const d = describe(date);
            const kind = d.sessionsThen.length
              ? "done"
              : d.rest
                ? "rest"
                : d.planned.length
                  ? "planned"
                  : "";
            return (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                aria-label={aria(date, d)}
                className={c(
                  `mini-day ${kind}${date === today ? " today" : ""}${fromDateKey(date).getMonth() !== month ? " outside" : ""}`,
                )}
              >
                {fromDateKey(date).getDate()}
              </button>
            );
          })}
        </div>
        <div className={c("legend")} aria-hidden="true">
          <span>
            <i className={c("key practiced")} />
            Practiced
          </span>
          <span>
            <i className={c("key planned")} />
            Planned
          </span>
          <span>
            <i className={c("key rest")} />
            Rest
          </span>
        </div>
      </Card>
    );
  }

  return (
    <Card
      as="section"
      pad="lg"
      className={c("panel month")}
      aria-labelledby="month-title"
    >
      <div className={c("panel-head")}>
        <div>
          <h2 id="month-title">{monthName}</h2>
          {onDropRoutine && (
            <span
              className={c("muted small save-status")}
              role="status"
              data-testid="month-save"
            >
              {saveState}
            </span>
          )}
        </div>
        <div className={c("legend")} aria-hidden="true">
          <span>
            <i className={c("key done")} />
            Completed
          </span>
          <span>
            <i className={c("key planned")} />
            Planned
          </span>
          <span>
            <i className={c("key rest")} />
            Rest
          </span>
          <span>
            <Icon name="note" size={12} />
            Note
          </span>
        </div>
      </div>
      {onDropRoutine && routines.length > 0 && (
        <RoutineTray
          routines={routines}
          daysLeft={7}
          onNextWeek={() => {}}
          hint={
            TOUCH
              ? "Your routines. Pick a day below to plan one"
              : "Your routines. Drag one onto a day"
          }
        />
      )}
      <div className={c("month-scroll")}>
        <div
          className={c(`month-grid${dragging ? " dragging" : ""}`)}
          data-testid="month"
        >
          {WEEKDAYS.map((d) => (
            <span key={d} className={c("month-weekday")}>
              {d}
            </span>
          ))}
          {cells.map((date) => {
            const d = describe(date);
            const items: {
              key: string;
              kind: "done" | "planned";
              name: string;
              minutes?: number;
            }[] = [
              ...d.sessionsThen.map((s) => ({
                key: s.id,
                kind: "done" as const,
                name: s.routineTitle,
              })),
              ...d.planned.map((r, i) => ({
                key: `p${i}`,
                kind: "planned" as const,
                name: r?.title ?? t("Routine no longer available"),
                minutes: routineMinutes(r),
              })),
            ];
            return (
              <button
                key={date}
                type="button"
                onClick={() => onPick(date)}
                aria-label={aria(date, d)}
                data-testid={`month-day-${date}`}
                className={c(
                  `month-cell${fromDateKey(date).getMonth() !== month ? " outside" : ""}${date === today ? " today" : ""}${date < today ? " past" : ""}${over === date ? " drop" : ""}`,
                )}
                onDragEnter={(event) => {
                  if (
                    !onDropRoutine ||
                    !event.dataTransfer.types.includes(ROUTINE_TYPE)
                  )
                    return;
                  if (date < today || d.rest) {
                    onRefused?.(date < today ? "past" : "rest");
                    return;
                  }
                  event.preventDefault();
                  setOver(date);
                }}
                onDragOver={(event) => {
                  if (
                    !onDropRoutine ||
                    date < today ||
                    d.rest ||
                    !event.dataTransfer.types.includes(ROUTINE_TYPE)
                  )
                    return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setOver(date);
                }}
                onDragLeave={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  )
                    setOver(null);
                }}
                onDrop={(event) => {
                  setOver(null);
                  const routineId = event.dataTransfer.getData(ROUTINE_TYPE);
                  if (!onDropRoutine || !routineId || date < today || d.rest)
                    return;
                  event.preventDefault();
                  onDropRoutine(date, routineId);
                }}
              >
                <span className={c("month-day-row")}>
                  <span className={c("month-day")}>
                    {fromDateKey(date).getDate()}
                  </span>
                  {d.note && <Icon name="note" size={13} />}
                </span>
                {items.slice(0, 2).map((item) => (
                  <span key={item.key} className={c(`month-item ${item.kind}`)}>
                    <span className={c("month-item-name")}>
                      {item.kind === "done" && "✓ "}
                      {item.name}
                    </span>
                    {item.minutes ? (
                      <span className={c("month-item-min")}>
                        {item.minutes} min
                      </span>
                    ) : null}
                  </span>
                ))}
                {items.length > 2 && (
                  <span className={c("month-more")}>
                    +{items.length - 2} more
                  </span>
                )}
                {d.rest && (
                  <span className={c("month-item rest")}>
                    <Icon name="rest" size={12} /> Rest
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p className={c("muted small")}>
        Pick a day to open its week
        {onDropRoutine && !TOUCH
          ? ", or drag a routine onto a day to plan it"
          : ""}
        .
      </p>
    </Card>
  );
}
