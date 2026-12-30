import { useState } from "react";
import { useNavigate } from "react-router";
import { useServices } from "../app/services";
import { starterRoutine, type RoutineRecord } from "../services/practice/routines";
import { classes } from "../app/interaction/classes";
import { Icon } from "../app/frame/icons";
import { Button, Card } from "../ui";
import styles from "./CalendarPage.module.css";
import { label } from "./shared";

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

  async function start() {
    const routine = warmUp ?? (await repository.save(starterRoutine(user.id)));
    navigate(`/routines/${routine.id}/play`);
  }

  const pickedRoutine = routines.find((r) => r.id === picked);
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
      {routines.length > 0 && planDates.length > 0 && (
        <div className={c("plan-row")} data-testid="plan-week">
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
                onClick={() => setPicked(null)}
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
