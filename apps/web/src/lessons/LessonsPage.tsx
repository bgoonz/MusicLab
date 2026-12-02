import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import type { LessonRecord } from "../services/lessons";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import styles from "./LessonsPage.module.css";

const c = classes(styles);

export function formatLessonDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

/** Saved lessons, newest first. */
export function LessonsPage() {
  usePageMeta("Lessons | Practice Lab", "Your lesson notes and practice plans.", { index: false });
  const { lessons, user, auth } = useServices();
  const [list, setList] = useState<LessonRecord[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Signing in or out swaps the repository; a slow answer for the old one is ignored.
    let live = true;
    setList(null);
    setError("");
    lessons.list().then((found) => live && setList(found)).catch((e: unknown) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [lessons, attempt]);

  return (
    <main className={c("page lessons")}>
      <div className={c("tool-head")}>
        <div>
          <h1>Lessons</h1>
          <p className={c("muted")}>Your lesson notes and what to practice from each one.</p>
        </div>
        <div className={c("row")}>
          <Link to="/live" className={c("button")} data-testid="live-lesson">Start a live lesson</Link>
          <Link to="/lessons/new" className={c("button primary")} data-testid="new-lesson">Add a lesson</Link>
        </div>
      </div>
      {auth.canSignIn && user.isGuest && <p className={c("muted small")}>Saved on this device. Sign in to keep lessons in your account.</p>}

      {error && (
        <p className={c("error")} role="alert">
          Couldn't load your lessons: {error} <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </p>
      )}
      {list === null ? <p className={c("muted")} role="status">Loading your lessons…</p> : list.length === 0 ? (
        <div className={c("empty-shelf muted")}>
          <p>Paste the transcript of a lesson, or your notes from it. AI tidies it up into notes and a practice plan, and builds tools for the plan.</p>
          <p><Link to="/lessons/new">Add your first lesson</Link></p>
        </div>
      ) : (
        <div className={c("cards")} data-testid="lesson-list">
          {list.map((lesson) => {
            const done = lesson.plan.filter((item) => item.done).length;
            return (
              <Link key={lesson.id} to={`/lessons/${lesson.id}`} className={c("card")}>
                <span className={c("card-category")}>{formatLessonDate(lesson.lessonDate)}</span>
                <strong>{lesson.title}</strong>
                <span className={c("card-description")}>{lesson.summary || lesson.notes.slice(0, 200)}</span>
                <span className={c("card-meta")}>
                  {lesson.plan.length > 0 ? `${done} of ${lesson.plan.length} practiced` : lesson.cleaned ? "No practice plan" : "Not cleaned up yet"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
