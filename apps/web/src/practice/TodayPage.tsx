import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { timeAgo } from "../library/files";
import { newRoutine, starterRoutine, totalMinutes, type RoutineRecord, type SessionRecord } from "../services/routines";

/** Today's Practice: your routines, where you left off, and recent sessions. */
export function TodayPage() {
  const { routines, sessions, user, auth } = useServices();
  const navigate = useNavigate();
  const [list, setList] = useState<RoutineRecord[] | null>(null);
  const [recent, setRecent] = useState<SessionRecord[]>([]);

  useEffect(() => {
    setList(null);
    void routines.list().then((all) => setList(all.sort((a, b) => (b.lastPracticedAt ?? b.updatedAt) - (a.lastPracticedAt ?? a.updatedAt))));
    void sessions.list().then((all) => setRecent(all.sort((a, b) => b.endedAt - a.endedAt).slice(0, 6)));
  }, [routines, sessions]);

  async function create(routine: RoutineRecord, then: "edit" | "play") {
    const saved = await routines.save(routine);
    navigate(then === "edit" ? `/routines/${saved.id}` : `/routines/${saved.id}/play`);
  }

  const last = recent[0];

  return (
    <main className="page today">
      <div className="tool-head">
        <div>
          <h1>Today's practice</h1>
          <p className="muted">Routines open each drill with its settings and a timer, and end with a recap of what you did.</p>
        </div>
        <button type="button" className="primary" data-testid="new-routine" onClick={() => void create(newRoutine(user.id), "edit")}>New routine</button>
      </div>
      {auth.canSignIn && user.isGuest && <p className="muted small">Saved on this device. Sign in to keep routines and your practice history in your account.</p>}

      {last && (
        <section className="banner pick-up" data-testid="pick-up">
          <strong>Last time</strong>: {last.routineTitle}, {timeAgo(last.endedAt)}.{" "}
          {last.pickUp ? <>Pick up with: {last.pickUp}</> : null}
        </section>
      )}

      {list === null ? null : list.length === 0 ? (
        <div className="empty-shelf">
          <p className="muted">No routines yet. Start with a ready-made warm-up, build your own, or make one from a lesson's practice plan.</p>
          <div className="row center">
            <button type="button" className="primary" data-testid="starter-routine" onClick={() => void create(starterRoutine(user.id), "play")}>
              Start the 10-minute warm-up
            </button>
            <Link to="/lessons">From a lesson</Link>
          </div>
        </div>
      ) : (
        <div className="cards" data-testid="routines">
          {list.map((routine) => (
            <div key={routine.id} className="card routine-card">
              <span className="card-category">{totalMinutes(routine)} min · {routine.drills.length} {routine.drills.length === 1 ? "drill" : "drills"}</span>
              <strong>{routine.title}</strong>
              <span className="card-description">{routine.drills.map((d) => d.title).join(" → ") || "No drills yet"}</span>
              <span className="card-meta">{routine.lastPracticedAt ? `Practiced ${timeAgo(routine.lastPracticedAt)}` : "Not practiced yet"}</span>
              <div className="row">
                <Link to={`/routines/${routine.id}/play`} className={`button primary${routine.drills.length ? "" : " disabled"}`} aria-disabled={!routine.drills.length}
                  onClick={(event) => { if (!routine.drills.length) event.preventDefault(); }}>
                  Start
                </Link>
                <Link to={`/routines/${routine.id}`} className="button">Edit</Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <section className="shelf" aria-labelledby="history-title">
          <div className="shelf-head"><h2 id="history-title">Recent practice</h2></div>
          <ul className="history" data-testid="history">
            {recent.map((session) => {
              const minutes = Math.round(session.drills.reduce((sum, d) => sum + d.seconds, 0) / 60);
              return (
                <li key={session.id}>
                  <strong>{session.routineTitle}</strong>
                  <span className="muted small">{new Date(session.endedAt).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {minutes} min</span>
                  <span className="small">{session.drills.filter((d) => d.result?.summary).map((d) => `${d.title}: ${d.result!.summary}`).join(" · ")}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
