import { intlLocale } from "../i18n";
import { LoadingStatus } from "../ui/LoadingStatus";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { MoveBanner } from "../app/account/move-to-account";
import { useServices } from "../app/services";
import type { LessonRecord } from "../services/lessons/lessons";
import { explainError } from "../app/load-state";
import { usePageMeta } from "../app/page-meta";
import { classes } from "../app/interaction/classes";
import { ButtonLink, Notice, PageHeader } from "../ui";
import { useAiOff } from "../app/settings/settings";
import { Art } from "../art/Art";
import { lessonsScene } from "../art/scenes";
import { Icon, type IconName } from "../app/frame/icons";
import styles from "./LessonsPage.module.css";

const c = classes(styles);

/** What AI makes of a lesson. */
const DOES: readonly { icon: IconName; text: string }[] = [
  { icon: "guides", text: "Clear notes" },
  { icon: "planner", text: "A practice plan" },
  { icon: "build", text: "Tools for it" },
];

export function formatLessonDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString(intlLocale(), {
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
      .catch((e: unknown) => live && setError(explainError(e)));
    return () => {
      live = false;
    };
  }, [lessons, attempt]);

  return (
    <main className={c("page lessons")}>
      <PageHeader
        glow="violet"
        title="Lessons"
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

      {/* Saved before signing in: the account doesn't have them yet. */}
      <MoveBanner onMoved={() => setAttempt((n) => n + 1)} />

      {error && (
        <Notice tone="bad" role="alert">
          Couldn't load your lessons: {error}{" "}
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </Notice>
      )}
      {list === null ? (
        // Not beside the reason it failed.
        !error && <LoadingStatus>Loading your lessons…</LoadingStatus>
      ) : list.length === 0 ? (
        <section className={c("first")} aria-labelledby="first-lesson">
          <Art drawing={lessonsScene} className={c("first-art")} />
          <h2 id="first-lesson">Turn your lessons into practice</h2>
          <p>
            {aiOff
              ? "Keep the notes from each lesson here by date, ready when you practice."
              : "Paste a transcript or your notes. AI does the rest."}
          </p>
          {!aiOff && (
            <ul className={c("does")}>
              {DOES.map(({ icon, text }) => (
                <li key={text}>
                  <Icon name={icon} size={30} />
                  {text}
                </li>
              ))}
            </ul>
          )}
          <ButtonLink
            to="/lessons/new"
            variant="primary"
            size="lg"
            icon={<Icon name="plus" size={20} />}
          >
            Add your first lesson
          </ButtonLink>
        </section>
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
