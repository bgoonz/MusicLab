import {
  routineMinutes,
  weekdayOf,
  type CalendarWeek,
} from "../services/calendar";
import { type RoutineRecord, type SessionRecord } from "../services/routines";
import { classes } from "../app/classes";
import { Button, ButtonLink, Card } from "../ui";
import styles from "./CalendarPage.module.css";
import { label } from "./shared";

const c = classes(styles);

/**
 * The week as one chronological list, for narrow screens: each day's plan with a Start link and
 * what was practiced. Planning changes happen in the week view (or the planner).
 */
export function AgendaView({
  dates,
  today,
  week,
  routineById,
  byDate,
  planner,
  onToday,
}: {
  dates: string[];
  today: string;
  week: CalendarWeek | null;
  routineById: Map<string, RoutineRecord>;
  byDate: Map<string, SessionRecord[]>;
  /** Whether the planner chat is on the page (it isn't with AI off, nor in the phone apps). */
  planner: boolean;
  onToday: () => void;
}) {
  return (
    <div className={c("agenda")} data-testid="agenda">
      <div className={c("row spread")}>
        <span className={c("muted small")}>
          {planner
            ? "Plan changes in the week view or with the planner."
            : "Plan changes in the week view."}
        </span>
        <Button size="sm" data-testid="agenda-today" onClick={onToday}>
          Today
        </Button>
      </div>
      <ol className={c("agenda-list")}>
        {dates.map((date) => {
          const day = week?.days[weekdayOf(date)] ?? {
            slots: [],
            rest: false,
            note: "",
          };
          const practiced = byDate.get(date) ?? [];
          const done = new Set(practiced.map((s) => s.routineId));
          const past = date < today;
          return (
            <Card
              as="li"
              key={date}
              id={`agenda-${date}`}
              className={c(
                `agenda-day${date === today ? " today" : ""}${past ? " past" : ""}`,
              )}
            >
              <h3>
                {label(date, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
                {date === today && <span className={c("tag")}>Today</span>}
              </h3>
              {day.rest && <p className={c("muted small")}>Rest day</p>}
              {day.slots.length === 0 &&
                practiced.length === 0 &&
                !day.rest && (
                  <p className={c("muted small")}>
                    {past ? "No practice" : "Nothing planned"}
                  </p>
                )}
              <ul>
                {day.slots.map((slot, index) => {
                  const routine = routineById.get(slot.routineId);
                  return (
                    <li key={`${slot.routineId}-${index}`}>
                      {done.has(slot.routineId) && (
                        <span aria-label="Done">✓ </span>
                      )}
                      <strong>
                        {routine?.title ?? "Routine no longer available"}
                      </strong>
                      {routine && (
                        <span className={c("muted small")}>
                          {" "}
                          · {routineMinutes(routine)} min
                        </span>
                      )}
                      {routine &&
                        !done.has(slot.routineId) &&
                        date >= today && (
                          <>
                            {" "}
                            <ButtonLink
                              size="sm"
                              variant="primary"
                              to={`/routines/${routine.id}/play`}
                            >
                              Start
                            </ButtonLink>
                          </>
                        )}
                    </li>
                  );
                })}
                {practiced
                  .filter(
                    (s) =>
                      !day.slots.some((slot) => slot.routineId === s.routineId),
                  )
                  .map((session) => (
                    <li key={session.id}>
                      <span aria-label="Done">✓ </span>
                      {session.routineTitle}{" "}
                      <span className={c("muted small")}>· practiced</span>
                    </li>
                  ))}
              </ul>
              {day.note && <p className={c("small")}>{day.note}</p>}
            </Card>
          );
        })}
      </ol>
    </div>
  );
}
