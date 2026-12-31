import { useRef, useState } from "react";
import { focusIfLost } from "../app/interaction/motion";
import { useNavigate } from "react-router";
import { explainError } from "../app/load-state";
import { useServices } from "../app/services";
import { sentOrQueued } from "../services/firestore/queued-write";
import { starterRoutine, type RoutineRecord } from "../services/practice/routines/routines";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { Button, Card } from "../ui";
import styles from "./CalendarPage.module.css";
import { label } from "./shared";
import { readyChime } from "../practice/chime";

const c = classes(styles);

/**
 * The Calendar's first screen, before any practice is logged: "Today", one large button for the
 * 10-minute warm-up, and a tap-only way to plan the week (pick a routine, then a day). Dragging
 * still works below for people who know it.
 */
export function TodayStart({
  routines,
  planDates,
  today,
  onPlan,
}: {
  routines: RoutineRecord[];
  /** Days that can take a routine from here (the rest of this week), or none. */
  planDates: string[];
  today: string;
  onPlan: (routineId: string, date: string) => void;
}) {
  const { routines: repository, user } = useServices();
  const navigate = useNavigate();
  const [picked, setPicked] = useState<string | null>(null);
  const [planned, setPlanned] = useState<string | null>(null);
  const warmUp = routines.find((r) => r.title === "10-minute warm-up");

  // One press, one routine: a second press while the first is being saved made a copy.
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    if (starting) return;
    readyChime();
    setStarting(true);
    setError("");
    try {
      const routine = warmUp ?? starterRoutine(user.id);
      // Offline the save waits on this device; the warm-up starts.
      if (!warmUp) await sentOrQueued(repository.save(routine));
      navigate(`/routines/${routine.id}/play`);
    } catch (e) {
      setError(`Couldn't start: ${explainError(e)}`);
      setStarting(false);
    }
  }

  const pickedRoutine = routines.find((r) => r.id === picked);
  const chips = useRef<HTMLDivElement>(null);
  /** Days take the routines' place after a press, and the other way round: the keyboard goes to one of the new ones. */
  const toChip = (at: number) =>
    focusIfLost(() => chips.current?.querySelectorAll("button")[at]);
  return (
    <Card
      as="section"
      pad="lg"
      className={c("today-start")}
      aria-labelledby="today-start-title"
      data-testid="today-start"
    >
      <h2 id="today-start-title" className={c("today-title")}>
        Today
      </h2>
      <Button
        variant="primary"
        size="lg"
        className={c("today-start-button")}
        data-testid="starter-routine"
        icon={<Icon name="play" size={20} />}
        onClick={() => void start()}
      >
        Start the 10-minute warm-up
      </Button>
      <p className={c("muted small")}>
        Intervals, rhythm, then chord changes, each with a timer. You'll get a
        recap at the end.
      </p>
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {routines.length > 0 && planDates.length > 0 && (
        <div ref={chips} className={c("plan-row")} data-testid="plan-week">
          <span className={c("plan-label")}>Plan this week:</span>
          {pickedRoutine ? (
            <>
              <span className={c("muted small")}>{pickedRoutine.title} on</span>
              {planDates.map((date) => (
                <button
                  key={date}
                  type="button"
                  className={c("chip")}
                  data-testid={`plan-day-${date}`}
                  onClick={() => {
                    toChip(routines.indexOf(pickedRoutine));
                    onPlan(pickedRoutine.id, date);
                    setPlanned(
                      `${pickedRoutine.title} planned for ${date === today ? "today" : label(date, { weekday: "long" })}.`,
                    );
                    setPicked(null);
                  }}
                >
                  {date === today ? "Today" : label(date, { weekday: "short" })}
                </button>
              ))}
              <Button
                variant="link"
                className={c("small")}
                onClick={() => {
                  toChip(routines.indexOf(pickedRoutine));
                  setPicked(null);
                }}
              >
                Cancel
              </Button>
            </>
          ) : (
            routines.map((r) => (
              <button
                key={r.id}
                type="button"
                className={c("chip")}
                data-testid="plan-routine"
                onClick={() => {
                  toChip(0);
                  setPicked(r.id);
                  setPlanned(null);
                }}
              >
                {r.title}
              </button>
            ))
          )}
          {planned && (
            <span className={c("small")} role="status">
              {planned}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
