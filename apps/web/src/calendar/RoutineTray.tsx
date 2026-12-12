import { routineMinutes } from "../services/calendar";
import { type RoutineRecord } from "../services/routines";
import { ROUTINE_TYPE } from "./drag";
import { classes } from "../app/classes";
import { Button } from "../ui";
import styles from "./CalendarPage.module.css";
import { TOUCH } from "./shared";

const c = classes(styles);

/** Your routines as chips to drag onto a day. */
export function RoutineTray({
  routines,
  daysLeft,
  onNextWeek,
  hint,
}: {
  routines: RoutineRecord[];
  daysLeft: number;
  onNextWeek: () => void;
  /** Replaces the usual instructions. */ hint?: string;
}) {
  if (!routines.length)
    return (
      <p className={c("muted small routine-tray")}>
        {TOUCH
          ? "Make a routine below, then plan it with + Add routine on a day."
          : "Make a routine below, then drag it onto a day to plan it."}
      </p>
    );
  return (
    <div className={c("routine-tray")} data-testid="routine-tray">
      <span className={c("muted small")}>
        {hint ??
          (TOUCH
            ? "Your routines. Use + Add routine on a day to plan one"
            : "Your routines. Drag one onto a day, or use + Add routine")}
        {!hint && daysLeft <= 2 ? (
          <>
            , or{" "}
            <Button variant="link" className={c("small")} onClick={onNextWeek}>
              plan next week
            </Button>
          </>
        ) : null}
        :
      </span>
      {routines.map((r) => (
        <span
          key={r.id}
          className={c("tray-routine")}
          draggable
          data-testid="tray-routine"
          title={`Drag "${r.title}" onto a day to plan it`}
          onDragStart={(event) => {
            event.dataTransfer.setData(ROUTINE_TYPE, r.id);
            event.dataTransfer.effectAllowed = "copy";
          }}
        >
          {r.title} <span className={c("muted")}>{routineMinutes(r)} min</span>
        </span>
      ))}
    </div>
  );
}
