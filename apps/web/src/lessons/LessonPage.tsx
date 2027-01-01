import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { leaveRow } from "../app/interaction/keep-place";
import { focusIfLost } from "../app/interaction/motion";
import { useServices } from "../app/services";
import { templateManifest } from "../library/templates/templates";
import {
  applyDigest,
  applyLessonEdit,
  changeLesson,
  newPlanItemId,
  replacesOwnWork,
  writtenSince,
  type LessonRecord,
  type PlanItem,
} from "../services/lessons/lessons";
import {
  planItemSource,
  routineFromLesson,
} from "../services/practice/routines/routines";
import { sentOrQueued } from "../services/firestore/queued-write";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { ActionError, useAction } from "../app/interaction/action";
import { formatLessonDate } from "./LessonsPage";
import { useLessonDraft, type LessonDraft } from "./lesson-draft";
import { Notes } from "./Notes";
import { VideoResources } from "../videos/VideoResources";
import { LessonScores } from "./LessonScores";
import { lessonScores } from "../services/lessons/scores";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";
import { usePageMeta } from "../app/page-meta";
import { AiOptions } from "../app/ai/AiOptions";
import { AiUsage } from "../app/ai/free-ai";
import { useAiOff } from "../app/settings/settings";
import { classes } from "../app/interaction/classes";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Field,
  FieldRow,
  Notice,
  Section,
} from "../ui";
import styles from "./LessonPage.module.css";
import { useConfirm } from "../app/interaction/dialogs/ConfirmDialog";
import { PageLoadFailed, PageLoading, pageRead, useSlow } from "../app/load";
import { MissingItem, deviceLesson } from "../app/account/MissingItem";
import { explainActionError } from "../app/load-state";
import { t } from "../i18n";

const c = classes(styles);

/** What the Workshop gets when building a tool for a plan item. */
export interface LessonLink {
  lessonId: string;
  itemId: string;
  lessonTitle: string;
}

const templateTitle = (file: string) => templateManifest(file)?.title ?? file;

/** Lesson context for the tool generator: the item first, then the lesson's notes. */
export function lessonContext(lesson: LessonRecord, item: PlanItem) {
  return [
    `Lesson: ${lesson.title} (${lesson.lessonDate})`,
    `Practice item: ${item.title}`,
    item.details,
    "Lesson notes:",
    lesson.notes,
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 30_000);
}

function blankItem(): PlanItem {
  return {
    id: newPlanItemId(),
    title: "",
    details: "",
    minutes: null,
    toolIdea: "",
    template: null,
    toolId: null,
    done: false,
  };
}

/** One lesson: notes, the practice plan (with tools for its items) and the original transcript. */
export function LessonPage() {
  const { lessonId } = useParams();
  const { user } = useServices();
  const kept = useRef<LessonDraft | null>(null);
  if (!lessonId) return null;
  return (
    <LessonDetail
      key={`${user.id}:${lessonId}`}
      lessonId={lessonId}
      kept={kept}
    />
  );
}

function LessonDetail({
  lessonId,
  kept,
}: {
  lessonId: string;
  kept: RefObject<LessonDraft | null>;
}) {
  const { confirm, dialog } = useConfirm();
  const aiOff = useAiOff();
  usePageMeta("Lesson | Practice Lab", "Your lesson notes and practice plan.", {
    index: false,
  });
  const { lessons, tools, routines, user, scores } = useServices();
  const navigate = useNavigate();
  const cleanup = useLessonCleanup();
  const [lesson, setLesson] = useState<LessonRecord | null | undefined>(
    undefined,
  );
  const { draft, setDraft, opened } = useLessonDraft(
    kept,
    lessonId,
    user.isGuest,
  );
  /** The musician's tools by id; null until they're read, or when they can't be. */
  const [toolTitles, setToolTitles] = useState<Map<string, string> | null>(
    null,
  );
  const toolExists = (id: string) => toolTitles?.has(id) ?? true;
  const [savingDraft, setSavingDraft] = useState(false);
  const routine = useAction();
  const { dialog: leaveDialog } = useLeaveWarning(
    // Not before the lesson is read (an edit kept through a sign-in): the question is part of the page.
    lesson !== undefined &&
      draft !== null &&
      JSON.stringify(draft) !== JSON.stringify(opened.current),
  );
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt((n) => n + 1);
  const slow = useSlow(lesson === undefined && !loadError, attempt);
  /** The lesson as last saved, and saves waiting their turn (one at a time). */
  const saved = useRef<LessonRecord | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  /** The AI's notes until they are saved: a save that failed, or was held back, doesn't cost a second request. */
  const digested = useRef<{
    transcript: string;
    result: NonNullable<Awaited<ReturnType<typeof cleanup.run>>>;
  } | null>(null);

  useEffect(() => {
    // A different lesson or account: forget the old one, and ignore a slow answer for it.
    let live = true;
    setLesson(undefined);
    setLoadError(null);
    saved.current = null;
    pageRead(() => lessons.get(lessonId))
      .then((found) => {
        if (!live) return;
        saved.current = found;
        setLesson(found);
      })
      .catch((e: unknown) => live && setLoadError(e ?? new Error("No answer")));
    return () => {
      live = false;
    };
  }, [lessonId, lessons, attempt]);

  // Titles of the tools the plan links to, and which of them still exist.
  useEffect(() => {
    let live = true;
    tools.list().then(
      (list) => {
        if (live) setToolTitles(new Map(list.map((t) => [t.id, t.title])));
      },
      () => {}, // The links still open their tools; only the titles are missing.
    );
    return () => {
      live = false;
    };
  }, [tools]);

  /**
   * Apply a change to the lesson and save it. Changes run one at a time, each on top of the latest
   * saved lesson, so a check-off made while "Redo with AI" is running isn't lost.
   */
  function persist(
    change: (current: LessonRecord) => LessonRecord,
    { optimistic = true } = {},
  ): Promise<LessonRecord | null> {
    setError("");
    if (optimistic)
      setLesson((current) => (current ? change(current) : current));
    pending.current += 1;
    const run = queue.current.then(async () => {
      try {
        const base = saved.current;
        if (!base) return null;
        const next = await changeLesson(lessons, base, change);
        saved.current = next;
        return next;
      } catch (e) {
        setError(explainActionError(t("Couldn't save the lesson."), e));
        return null;
      } finally {
        pending.current -= 1;
        // Once nothing else is waiting, show exactly what was saved.
        if (pending.current === 0) setLesson(saved.current);
      }
    });
    queue.current = run;
    return run;
  }

  const back = { to: "/lessons", label: t("Back to your lessons") };
  if (loadError)
    return <PageLoadFailed error={loadError} onRetry={retry} back={back} />;
  if (lesson === undefined) return <PageLoading slow={slow} onRetry={retry} />;
  if (lesson === null)
    return (
      <>
        {leaveDialog}
        <MissingItem
          id={lessonId}
          find={deviceLesson}
          detail={t("This lesson may have been deleted.")}
          onMoved={retry}
          back={back}
        />
      </>
    );

  const editing = draft !== null;
  const view = draft ?? lesson;
  const updateItem = (id: string, change: Partial<PlanItem>) =>
    setDraft(
      (d) =>
        d && {
          ...d,
          plan: d.plan.map((item) =>
            item.id === id ? { ...item, ...change } : item,
          ),
        },
    );

  const drillCount = lesson.plan.filter((item) =>
    planItemSource(item, toolExists),
  ).length;

  async function redo(replace = false) {
    if (!lesson || !lesson.transcript) return;
    if (
      !replace && // Asked already, before the first try.
      replacesOwnWork(lesson) &&
      !(await confirm({
        title: lesson.cleaned
          ? "Write the notes and plan again?"
          : "Replace your notes and plan?",
        body: (
          <p>
            They're written from the transcript. Your own notes and the rest of
            the plan will be replaced; plan items you've built tools for or
            checked off are kept.
          </p>
        ),
        action: lesson.cleaned ? "Write them again" : "Replace them",
      }))
    )
      return;
    const { transcript } = lesson;
    const result =
      digested.current?.transcript === transcript
        ? digested.current.result
        : await cleanup.run(transcript, replace);
    if (!result) return;
    digested.current = { transcript, result };
    // What may be replaced is the lesson as it was at the press. Written since, it asks first.
    let asked = lesson;
    for (;;) {
      const newer: { lesson?: LessonRecord } = {};
      const done = await persist(
        (current) => {
          newer.lesson = writtenSince(asked, current) ? current : undefined;
          return (
            newer.lesson ?? applyDigest(current, result.digest, result.usage)
          );
        },
        { optimistic: false },
      );
      if (!done) return;
      if (!newer.lesson) break;
      asked = newer.lesson;
      if (
        !(await confirm({
          title: t("Replace what was written meanwhile?"),
          body: (
            <p>
              {t(
                "The AI's notes and plan are ready, but this lesson was changed while they were being written. Your notes, and plan items without a tool or a tick, will be replaced.",
              )}
            </p>
          ),
          action: t("Replace them"),
        }))
      )
        return;
    }
    digested.current = null;
  }

  async function remove() {
    if (
      !lesson ||
      !(await confirm({
        title: `Delete "${lesson.title}"?`,
        privateTitle: true,
        body: <p>Tools built from it stay in your library.</p>,
        action: "Delete lesson",
      }))
    )
      return;
    try {
      await sentOrQueued(lessons.remove(lesson.id));
      // Its scores live on this device; take them with it.
      for (const score of await lessonScores(scores, lesson.id).catch(() => []))
        await scores.remove(score.id).catch(() => {});
      navigate("/lessons");
    } catch (e) {
      setError(explainActionError(t("Couldn't delete the lesson."), e));
    }
  }

  function build(item: PlanItem) {
    if (!lesson) return;
    const link: LessonLink = {
      lessonId: lesson.id,
      itemId: item.id,
      lessonTitle: lesson.title,
    };
    const prompt = (
      item.toolIdea || [item.title, item.details].filter(Boolean).join(". ")
    ).slice(0, 4_000);
    navigate("/new", {
      state: { prompt, lesson: lessonContext(lesson, item), lessonLink: link },
    });
  }

  async function makeRoutine() {
    if (!lesson) return;
    const made = routineFromLesson(user.id, lesson, toolExists);
    if (
      await routine.run(
        () => sentOrQueued(routines.save(made)),
        "Couldn't make the routine.",
      )
    )
      navigate(`/routines/${made.id}`);
  }

  /** Save and Cancel give way to Edit: the keyboard goes there (to Save after one that failed). */
  const backToEdit = () =>
    focusIfLost(
      () =>
        document.querySelector<HTMLElement>(
          '[data-testid="edit-lesson"], [data-testid="save-lesson"]',
        ),
      { preventScroll: true },
    );

  async function saveDraft() {
    if (!draft || savingDraft) return;
    const edited = {
      title: draft.title.trim() || lesson!.title,
      lessonDate: draft.lessonDate,
      notes: draft.notes,
      plan: draft.plan
        .filter((item) => item.title.trim() || item.details.trim())
        // Written without a name: its first words stand in for one.
        .map((item) =>
          item.title.trim()
            ? item
            : {
                ...item,
                title: item.details.trim().split("\n")[0]!.slice(0, 120),
              },
        )
        .slice(0, LESSON_LIMITS.planItems),
    };
    const from = opened.current ?? lesson!;
    setSavingDraft(true);
    const done = await persist((current) =>
      applyLessonEdit(current, from, edited),
    );
    setSavingDraft(false);
    if (done) setDraft(null);
    backToEdit();
  }

  return (
    <main className={c("page lesson")}>
      {dialog}
      {leaveDialog}
      {/* The shared .tool-head: in Edit, the title and date become fields where the h1 was. */}
      <div className={c("tool-head")}>
        <div className={c("grow")}>
          <p className={c("crumbs")}>
            <Link to="/lessons">Lessons</Link>
          </p>
          {editing ? (
            <FieldRow>
              <Field label="Title" className={c("grow-field")}>
                <input
                  type="text"
                  maxLength={120}
                  value={view.title}
                  data-testid="edit-title"
                  onChange={(e) => setDraft({ ...view, title: e.target.value })}
                />
              </Field>
              <Field label="Lesson date" className={c("date-field")}>
                <input
                  type="date"
                  value={view.lessonDate}
                  onChange={(e) =>
                    e.target.value &&
                    setDraft({ ...view, lessonDate: e.target.value })
                  }
                />
              </Field>
            </FieldRow>
          ) : (
            <>
              <h1 data-testid="lesson-heading" data-help-private>
                {lesson.title}
              </h1>
              <p className={c("muted")}>
                {formatLessonDate(lesson.lessonDate)}
              </p>
            </>
          )}
        </div>
        <div className={c("row")}>
          {editing ? (
            <>
              <Button
                variant="primary"
                data-testid="save-lesson"
                disabled={savingDraft}
                onClick={() => void saveDraft()}
              >
                Save
              </Button>
              <Button
                // Its own, or the keyboard would be on "Clean up with AI", which takes its place.
                key="cancel"
                disabled={savingDraft}
                onClick={() => {
                  setDraft(null);
                  backToEdit();
                }}
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button
                data-testid="edit-lesson"
                onClick={() => {
                  opened.current = lesson;
                  setDraft(structuredClone(lesson));
                }}
              >
                Edit
              </Button>
              {lesson.transcript && !cleanup.state.busy && !aiOff && (
                <Button data-testid="redo-lesson" onClick={() => void redo()}>
                  {lesson.cleaned ? "Redo with AI" : "Clean up with AI"}
                </Button>
              )}
              {lesson.transcript && !aiOff && <AiOptions kind="assist" />}
              {cleanup.state.busy && (
                <Button onClick={cleanup.cancel}>Cancel</Button>
              )}
              <Button variant="danger" onClick={() => void remove()}>
                Delete
              </Button>
            </>
          )}
        </div>
      </div>
      <CleanupStatus state={cleanup.state} onReplace={() => void redo(true)} />
      {lesson.transcript && !draft && !aiOff && <AiUsage kind="assist" />}
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}

      {lesson.summary && !editing && (
        <Card
          as="p"
          tone="muted"
          pad="sm"
          data-testid="lesson-summary"
          data-help-private
        >
          {lesson.summary}
        </Card>
      )}
      {lesson.topics.length > 0 && !editing && (
        <div className={c("row wrap")} data-help-private>
          {lesson.topics.map((topic) => (
            <Badge key={topic}>{topic}</Badge>
          ))}
        </div>
      )}

      <Section
        className={c("lesson-section")}
        title="Practice plan"
        headingId="plan-title"
        action={
          <>
            {editing && (
              <Button
                disabled={view.plan.length >= LESSON_LIMITS.planItems}
                title={
                  view.plan.length >= LESSON_LIMITS.planItems
                    ? `A plan holds up to ${LESSON_LIMITS.planItems} items`
                    : undefined
                }
                onClick={() =>
                  setDraft({ ...view, plan: [...view.plan, blankItem()] })
                }
              >
                Add item
              </Button>
            )}
            {!editing && drillCount > 0 && (
              <Button
                data-testid="make-routine"
                disabled={routine.busy}
                onClick={() => void makeRoutine()}
              >
                Make a practice routine ({drillCount}{" "}
                {drillCount === 1 ? "drill" : "drills"})
              </Button>
            )}
          </>
        }
      >
        <ActionError error={routine.error} />
        {view.plan.length === 0 && !editing && (
          <p className={c("muted")}>
            {lesson.cleaned || aiOff
              ? "No practice items. Use Edit to add some."
              : "Clean up the lesson with AI to get a practice plan, or use Edit to write one."}
          </p>
        )}
        <ol className={c("plan")} data-testid="plan">
          {view.plan.map((item) =>
            editing ? (
              <Card
                as="li"
                pad="sm"
                key={item.id}
                className={c("plan-item editing")}
              >
                <FieldRow>
                  <Field label="What to practice" className={c("grow-field")}>
                    <input
                      type="text"
                      maxLength={120}
                      value={item.title}
                      onChange={(e) =>
                        updateItem(item.id, { title: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Minutes a day" className={c("date-field")}>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={item.minutes ?? ""}
                      onChange={(e) =>
                        updateItem(item.id, {
                          minutes: e.target.value
                            ? Math.min(
                                240,
                                Math.max(1, Math.round(Number(e.target.value))),
                              )
                            : null,
                        })
                      }
                    />
                  </Field>
                </FieldRow>
                <Field label="How">
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={item.details}
                    onChange={(e) =>
                      updateItem(item.id, { details: e.target.value })
                    }
                  />
                </Field>
                <Field label="Tool to build for it">
                  <textarea
                    rows={2}
                    maxLength={800}
                    value={item.toolIdea}
                    placeholder="A metronome that…"
                    onChange={(e) =>
                      updateItem(item.id, { toolIdea: e.target.value })
                    }
                  />
                </Field>
                <div className={c("row")}>
                  <Button
                    variant="danger"
                    onClick={(event) => {
                      const leave = leaveRow(event.currentTarget);
                      setDraft({
                        ...view,
                        plan: view.plan.filter((p) => p.id !== item.id),
                      });
                      leave();
                    }}
                  >
                    Remove item
                  </Button>
                </div>
              </Card>
            ) : (
              <Card as="li" pad="sm" key={item.id} className={c("plan-item")}>
                <label className={c("plan-check")}>
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={`Practiced: ${item.title}`}
                    data-help-name="Practiced"
                    onChange={() =>
                      void persist((current) => ({
                        ...current,
                        plan: current.plan.map((p) =>
                          p.id === item.id ? { ...p, done: !item.done } : p,
                        ),
                      }))
                    }
                  />
                </label>
                <div className={c("plan-body")}>
                  <div className={c("plan-title")}>
                    <strong data-help-private>{item.title}</strong>
                    {item.minutes !== null && <Badge>{item.minutes} min</Badge>}
                  </div>
                  {item.details && (
                    <p className={c("muted")} data-help-private>
                      {item.details}
                    </p>
                  )}
                  <div className={c("row wrap plan-actions")}>
                    {item.toolId && toolExists(item.toolId) ? (
                      <ButtonLink
                        variant="primary"
                        to={`/t/${item.toolId}`}
                        data-testid="open-plan-tool"
                      >
                        Practice with{" "}
                        {toolTitles?.get(item.toolId) ?? "your tool"}
                      </ButtonLink>
                    ) : (
                      (item.toolIdea || !item.template) &&
                      !aiOff && (
                        <Button
                          data-testid="build-plan-tool"
                          variant={item.template ? "secondary" : "primary"}
                          onClick={() => build(item)}
                        >
                          Build a tool for this
                        </Button>
                      )
                    )}
                    {item.template && (
                      <ButtonLink
                        to={`/templates/${item.template}`}
                        data-testid="open-plan-template"
                      >
                        Use {templateTitle(item.template)}
                      </ButtonLink>
                    )}
                  </div>
                </div>
              </Card>
            ),
          )}
        </ol>
      </Section>

      <Section
        className={c("lesson-section")}
        title="Notes"
        headingId="notes-title"
      >
        {editing ? (
          <textarea
            className={c("notes-editor")}
            aria-labelledby="notes-title"
            rows={18}
            maxLength={40_000}
            value={view.notes}
            data-testid="edit-notes"
            onChange={(e) => setDraft({ ...view, notes: e.target.value })}
          />
        ) : lesson.notes ? (
          <Notes source={lesson.notes} lines={!lesson.cleaned} />
        ) : (
          <p className={c("muted")}>No notes yet.</p>
        )}
      </Section>

      {!editing && (
        <VideoResources
          resources={lesson}
          kind="lesson"
          onChange={async (change) =>
            Boolean(
              await persist((current) => ({ ...current, ...change(current) }), {
                optimistic: false,
              }),
            )
          }
        />
      )}

      {!editing && (
        <LessonScores lessonId={lesson.id} className={c("lesson-section")} />
      )}

      {lesson.transcript && lesson.transcript !== lesson.notes && (
        <details className={c("lesson-section transcript")}>
          <summary>Original transcript</summary>
          <pre data-help-private>{lesson.transcript}</pre>
        </details>
      )}
      {lesson.usage && (
        <p className={c("muted small")}>
          Cleaned up with {lesson.usage.model}
          {lesson.usage.cost !== undefined
            ? ` · $${lesson.usage.cost.toFixed(3)}`
            : ""}
        </p>
      )}
    </main>
  );
}
