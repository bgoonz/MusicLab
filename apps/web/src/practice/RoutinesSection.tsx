import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { timeAgo } from "../library/files";
import { newRoutine, starterRoutine, totalMinutes, type RoutineRecord, type SessionRecord } from "../services/routines";
import { classes } from "../app/classes";
import styles from "./RoutinesSection.module.css";
import { ROUTINE_TYPE } from "../calendar/drag";
import { hasVideoResources } from "../services/youtube-library";

const c = classes(styles);

/**
 * Your routines and where you left off: the practice part of the calendar page
 * (it used to be the Today page). `refreshKey` reloads it after the calendar or planner changes data.
 */
export function RoutinesSection({ refreshKey = 0, draggable = false, starter = true }: {
  refreshKey?: number;
  /** Cards can be dragged onto the calendar. */
  draggable?: boolean;
  /** Offer the starter warm-up when there are no routines (off when the page already leads with it). */
  starter?: boolean;
}) {
  const { routines, sessions, user } = useServices();
  const navigate = useNavigate();
  const [list, setList] = useState<RoutineRecord[] | null>(null);
  // The latest session, for "Last time" (practiced days show on the calendar itself).
  const [last, setLast] = useState<SessionRecord | null>(null);
  // A new routine is named first and only saved once it has a name.
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    setList(null);
    void routines.list().then((all) => setList(all.sort((a, b) => (b.lastPracticedAt ?? b.updatedAt) - (a.lastPracticedAt ?? a.updatedAt))));
    void sessions.list().then((all) => setLast(all.sort((a, b) => b.endedAt - a.endedAt)[0] ?? null));
  }, [routines, sessions, refreshKey]);

  async function create(routine: RoutineRecord, then: "edit" | "play") {
    const saved = await routines.save(routine);
    navigate(then === "edit" ? `/routines/${saved.id}` : `/routines/${saved.id}/play`);
  }

  return (
    <div className={c("routines-section")}>
      <div className={c("shelf-head")}>
        <div>
          <h2>Your routines</h2>
          <p className={c("muted small")}>Routines open each drill with its settings and a timer, and end with a recap of what you did.</p>
        </div>
        {!naming && <button type="button" className={c("primary")} data-testid="new-routine" onClick={() => setNaming(true)}>New routine</button>}
      </div>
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
          <label className={c("grow")}>
            <span className={c("small")}>Name the routine</span>
            <input
              type="text"
              autoFocus
              maxLength={120}
              value={name}
              placeholder="Morning technique"
              data-testid="new-routine-name"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") { setNaming(false); setName(""); } }}
            />
          </label>
          <button type="submit" className={c("primary")} disabled={!name.trim()} data-testid="create-routine">Create</button>
          <button type="button" onClick={() => { setNaming(false); setName(""); }}>Cancel</button>
        </form>
      )}

      {last && (
        <section className={c("banner pick-up")} data-testid="pick-up">
          <strong>Last time</strong>: {last.routineTitle}, {timeAgo(last.endedAt)}.{" "}
          {last.pickUp ? <>Pick up with: {last.pickUp}</> : null}
        </section>
      )}

      {list === null ? <p className={c("muted")} role="status">Loading your routines…</p> : list.length === 0 ? (
        <div className={c("empty-shelf")}>
          <p className={c("muted")}>No routines yet. Start with a ready-made warm-up, build your own, or make one from a lesson's practice plan.</p>
          <div className={c("row center")}>
            {starter && (
              <button type="button" className={c("primary")} data-testid="starter-routine" onClick={() => void create(starterRoutine(user.id), "play")}>
                Start the 10-minute warm-up
              </button>
            )}
            <Link to="/lessons">From a lesson</Link>
          </div>
        </div>
      ) : (
        <div className={c("cards")} data-testid="routines">
          {list.map((routine) => {
            const canStart = routine.drills.length > 0 || hasVideoResources(routine);
            return (
              <div key={routine.id} className={c(`card routine-card${draggable ? " draggable" : ""}`)} data-testid="routine-card" draggable={draggable}
                title={draggable ? `Drag "${routine.title}" onto a day to plan it` : undefined}
                onDragStart={(event) => { event.dataTransfer.setData(ROUTINE_TYPE, routine.id); event.dataTransfer.effectAllowed = "copy"; }}>
                <span className={c("card-category")}>{totalMinutes(routine)} min · {routine.drills.length} {routine.drills.length === 1 ? "drill" : "drills"}</span>
                <strong>{routine.title}</strong>
                <span className={c("card-description")}>{routine.drills.map((d) => d.title).join(" → ") || (canStart ? "YouTube practice" : "No drills yet")}</span>
                <span className={c("card-meta")}>{routine.lastPracticedAt ? `Practiced ${timeAgo(routine.lastPracticedAt)}` : "Not practiced yet"}</span>
                <div className={c("row")}>
                  <Link to={`/routines/${routine.id}/play`} className={c(`button primary${canStart ? "" : " disabled"}`)} aria-disabled={!canStart}
                    onClick={(event) => { if (!canStart) event.preventDefault(); }}>
                    Start
                  </Link>
                  <Link to={`/routines/${routine.id}`} className={c("button")}>Edit</Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
