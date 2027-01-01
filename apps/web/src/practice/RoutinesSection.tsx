import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ActionError, useAction } from "../app/interaction/action";
import { LoadFailed, useLoad } from "../app/load";
import { useServices } from "../app/services";
import { focusIfLost } from "../app/interaction/motion";
import { composing } from "@practice-lab/protocol";
import { t } from "../i18n";
import { timeAgo } from "../library/export/files";
import {
  newRoutine,
  routineSessions,
  starterRoutine,
  totalMinutes,
  type RoutineRecord,
  type SessionRecord,
} from "../services/practice/routines/routines";
import { wasPracticed } from "../services/practice/calendar/calendar";
import { sentOrQueued } from "../services/firestore/queued-write";
import { classes } from "../app/interaction/classes";
import { Button, ButtonLink, EmptyState, Field, Notice, Section } from "../ui";
import styles from "./RoutinesSection.module.css";
import { ROUTINE_TYPE } from "../calendar/drag";
import { readyChime } from "./chime";
import { hasVideoResources } from "../services/tools/youtube-library";

const c = classes(styles);

/**
 * Your routines and where you left off: the practice part of the calendar page
 * (it used to be the Today page). `refreshKey` reloads it after the calendar or planner changes data.
 */
export function RoutinesSection({
  refreshKey = 0,
  draggable = false,
  starter = true,
}: {
  refreshKey?: number;
  /** Cards can be dragged onto the calendar. */
  draggable?: boolean;
  /** Offer the starter warm-up when there are no routines (off when the page already leads with it). */
  starter?: boolean;
}) {
  const { routines, sessions, user } = useServices();
  const navigate = useNavigate();
  const reading = useLoad<RoutineRecord[]>(
    async () =>
      (await routines.list()).sort(
        (a, b) =>
          (b.lastPracticedAt ?? b.updatedAt) -
          (a.lastPracticedAt ?? a.updatedAt),
      ),
    [routines, refreshKey],
  );
  // Read again after a change: the list stays meanwhile, so the cards don't vanish under the pointer.
  const kept = useRef<{ of: unknown; list?: RoutineRecord[] }>({ of: null });
  if (reading.value) kept.current = { of: routines, list: reading.value };
  const list =
    reading.value ??
    (kept.current.of === routines ? kept.current.list : undefined);
  const making = useAction();
  // The latest session, for "Last time" (practiced days show on the calendar itself).
  const [last, setLast] = useState<SessionRecord | null>(null);
  // A new routine is named first and only saved once it has a name.
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const newButton = useRef<HTMLButtonElement>(null);
  const cancelNaming = () => {
    setNaming(false);
    setName("");
    focusIfLost(() => newButton.current);
  };

  useEffect(() => {
    let live = true;
    // Only for "Last time": unread, the line isn't there.
    sessions.list().then(
      (all) =>
        live &&
        setLast(
          routineSessions(all)
            .filter(wasPracticed)
            .sort((a, b) => b.endedAt - a.endedAt)[0] ?? null,
        ),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [sessions, refreshKey]);

  const create = (routine: RoutineRecord, then: "edit" | "play") => {
    if (then === "play") readyChime();
    return making.run(async () => {
      await sentOrQueued(routines.save(routine));
      navigate(
        then === "edit"
          ? `/routines/${routine.id}`
          : `/routines/${routine.id}/play`,
      );
    }, t("Couldn't save the routine."));
  };

  return (
    <Section
      className={c("routines-section")}
      title="Your routines"
      action={
        !naming && (
          <Button
            ref={newButton}
            data-testid="new-routine"
            onClick={() => setNaming(true)}
          >
            New routine
          </Button>
        )
      }
    >
      {naming && (
        <form
          className={c("row")}
          data-testid="new-routine-form"
          onSubmit={(event) => {
            event.preventDefault();
            const title = name.trim();
            if (!title) return;
            void create(newRoutine(user.id, title.slice(0, 120)), "edit");
          }}
        >
          <Field label="Name the routine" className={c("grow")}>
            <input
              type="text"
              autoFocus
              maxLength={120}
              value={name}
              placeholder="Morning technique"
              data-testid="new-routine-name"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !composing(event)) cancelNaming();
              }}
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            disabled={!name.trim() || making.busy}
            data-testid="create-routine"
          >
            Create
          </Button>
          <Button onClick={cancelNaming}>Cancel</Button>
        </form>
      )}
      <ActionError error={making.error} />

      {last && (
        <Notice data-testid="pick-up">
          <strong>Last time</strong>: {last.routineTitle},{" "}
          {timeAgo(last.endedAt)}.{" "}
          {last.pickUp ? <>Pick up with: {last.pickUp}</> : null}
        </Notice>
      )}

      {reading.status === "failed" ? (
        <LoadFailed
          what={t("Couldn't load your routines.")}
          error={reading.error}
          onRetry={reading.retry}
        />
      ) : !list ? (
        <LoadingStatus>Loading your routines…</LoadingStatus>
      ) : list.length === 0 ? (
        <EmptyState
          action={
            <div className={c("row center")}>
              {starter && (
                <Button
                  variant="primary"
                  data-testid="starter-routine"
                  disabled={making.busy}
                  onClick={() => void create(starterRoutine(user.id), "play")}
                >
                  Start the 10-minute warm-up
                </Button>
              )}
              <Link to="/lessons">From a lesson</Link>
            </div>
          }
        >
          No routines yet. Start with a ready-made warm-up, build your own, or
          make one from a lesson's practice plan.
        </EmptyState>
      ) : (
        <div className={c("cards")} data-testid="routines">
          {list.map((routine) => {
            const canStart =
              routine.drills.length > 0 || hasVideoResources(routine);
            return (
              <div
                key={routine.id}
                className={c(
                  `card routine-card${draggable ? " draggable" : ""}`,
                )}
                data-testid="routine-card"
                draggable={draggable}
                title={
                  draggable
                    ? `Drag "${routine.title}" onto a day to plan it`
                    : undefined
                }
                onDragStart={(event) => {
                  event.dataTransfer.setData(ROUTINE_TYPE, routine.id);
                  event.dataTransfer.effectAllowed = "copy";
                }}
              >
                <span className={c("card-category")}>
                  {totalMinutes(routine)} min · {routine.drills.length}{" "}
                  {routine.drills.length === 1 ? "drill" : "drills"}
                </span>
                <strong>{routine.title}</strong>
                <span className={c("card-description")}>
                  {routine.drills.map((d) => d.title).join(" → ") ||
                    (canStart ? "YouTube practice" : "No drills yet")}
                </span>
                <span className={c("card-meta")}>
                  {routine.lastPracticedAt
                    ? `Practiced ${timeAgo(routine.lastPracticedAt)}`
                    : "Not practiced yet"}
                </span>
                <div className={c("row")}>
                  <ButtonLink
                    variant="primary"
                    to={`/routines/${routine.id}/play`}
                    className={canStart ? undefined : "disabled"}
                    aria-disabled={!canStart}
                    onClick={(event) => {
                      if (!canStart) event.preventDefault();
                      else readyChime();
                    }}
                  >
                    Start
                  </ButtonLink>
                  <ButtonLink to={`/routines/${routine.id}`}>Edit</ButtonLink>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}
