import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useServices } from "../app/services";
import type { LessonRecord } from "../services/lessons";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/classes";
import { ButtonLink, EmptyState, Notice, PageHeader } from "../ui";
import { useAiOff } from "../app/settings";
import styles from "./LessonsPage.module.css";

const c = classes(styles);

export function formatLessonDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Saved lessons, newest first. */
export function LessonsPage() {
  usePageMeta(
    "Lessons | Practice Lab",
    "Your lesson notes and practice plans.",
    { index: false },
  );
  const { lessons } = useServices();
  const aiOff = useAiOff();
  const [list, setList] = useState<LessonRecord[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Signing in or out swaps the repository; a slow answer for the old one is ignored.
    let live = true;
    setList(null);
    setError("");
    lessons
      .list()
      .then((found) => live && setList(found))
      .catch((e: unknown) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [lessons, attempt]);

  return (
    <main className={c("page lessons")}>
      <PageHeader
        title="Lessons"
        lede="Your lesson notes and what to practice from each one."
        actions={
          <>
            <ButtonLink to="/live" data-testid="live-lesson">
              Start a live lesson
            </ButtonLink>
            <ButtonLink
              to="/lessons/new"
              variant="primary"
              data-testid="new-lesson"
            >
              Add a lesson
            </ButtonLink>
          </>
        }
      />

      {error && (
        <Notice tone="bad" role="alert">
          Couldn't load your lessons: {error}{" "}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </Notice>
      )}
      {list === null ? (
        <LoadingStatus>Loading your lessons…</LoadingStatus>
      ) : list.length === 0 ? (
        <EmptyState
          action={<Link to="/lessons/new">Add your first lesson</Link>}
        >
          Paste the transcript of a lesson, or your notes from it.
          {aiOff
            ? " They stay here by date, ready when you practice."
            : " AI turns it into notes and a practice plan, and can build a tool for anything in the plan."}
        </EmptyState>
      ) : (
        <div className={c("cards")} data-testid="lesson-list">
          {list.map((lesson) => {
            const done = lesson.plan.filter((item) => item.done).length;
            return (
              <Link
                key={lesson.id}
                to={`/lessons/${lesson.id}`}
                className={c("card")}
              >
                <span className={c("card-category")}>
                  {formatLessonDate(lesson.lessonDate)}
                </span>
                <strong data-help-private>{lesson.title}</strong>
                <span className={c("card-description")} data-help-private>
                  {lesson.summary || lesson.notes.slice(0, 200)}
                </span>
                <span className={c("card-meta")}>
                  {lesson.plan.length > 0
                    ? `${done} of ${lesson.plan.length} practiced`
                    : lesson.cleaned
                      ? "No practice plan"
                      : "Not cleaned up yet"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
