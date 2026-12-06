import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { TEMPLATES } from "../library/templates";
import { applyDigest, newPlanItemId, type LessonRecord, type PlanItem } from "../services/lessons";
import { routineFromLesson } from "../services/routines";
import { formatLessonDate } from "./LessonsPage";
import { Notes } from "./Notes";
import { VideoResources } from "../videos/VideoResources";
import { LessonScores } from "./LessonScores";
import { lessonScores } from "../services/scores";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";
import { usePageMeta } from "../app/page-meta";
import { AiOptions } from "../app/AiOptions";
import { AiUsage } from "../app/free-ai";
import { useAiOff } from "../app/settings";
import { classes } from "../app/classes";
import styles from "./LessonPage.module.css";
import { useConfirm } from "../app/ConfirmDialog";

const c = classes(styles);

/** What the Workshop gets when building a tool for a plan item. */
export interface LessonLink {
  lessonId: string;
  itemId: string;
  lessonTitle: string;
}

const templateTitle = (file: string) => TEMPLATES.find((t) => t.file === file)?.tool?.manifest.title ?? file;

/** Lesson context for the tool generator: the item first, then the lesson's notes. */
export function lessonContext(lesson: LessonRecord, item: PlanItem) {
  return [`Lesson: ${lesson.title} (${lesson.lessonDate})`, `Practice item: ${item.title}`, item.details, "Lesson notes:", lesson.notes]
    .filter(Boolean).join("\n\n").slice(0, 30_000);
}

function blankItem(): PlanItem {
  return { id: newPlanItemId(), title: "", details: "", minutes: null, toolIdea: "", template: null, toolId: null, done: false };
}

/** One lesson: notes, the practice plan (with tools for its items) and the original transcript. */
export function LessonPage() {
  const { lessonId } = useParams();
  const { user } = useServices();
  if (!lessonId) return null;
  return <LessonDetail key={`${user.id}:${lessonId}`} lessonId={lessonId} />;
}

function LessonDetail({ lessonId }: { lessonId: string }) {
  const { confirm, dialog } = useConfirm();
  const aiOff = useAiOff();
  usePageMeta("Lesson | Practice Lab", "Your lesson notes and practice plan.", { index: false });
  const { lessons, tools, routines, user, scores } = useServices();
  const navigate = useNavigate();
  const cleanup = useLessonCleanup();
  const [lesson, setLesson] = useState<LessonRecord | null | undefined>(undefined);
  const [draft, setDraft] = useState<LessonRecord | null>(null);
  const [toolTitles, setToolTitles] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  /** The lesson as last saved, and saves waiting their turn (one at a time). */
  const saved = useRef<LessonRecord | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  useEffect(() => {
    // A different lesson or account: forget the old one, and ignore a slow answer for it.
    let live = true;
    setLesson(undefined);
    setLoadError("");
    saved.current = null;
    lessons.get(lessonId).then((found) => {
      if (!live) return;
      saved.current = found;
      setLesson(found);
    }).catch((e: unknown) => live && setLoadError((e as Error).message));
    return () => { live = false; };
  }, [lessonId, lessons, attempt]);

  // Titles of the tools the plan links to, and which of them still exist.
  useEffect(() => {
    void tools.list().then((list) => setToolTitles(new Map(list.map((t) => [t.id, t.title]))));
  }, [tools]);

  /**
   * Apply a change to the lesson and save it. Changes run one at a time, each on top of the latest
   * saved lesson, so a check-off made while "Redo with AI" is running isn't lost.
   */
  function persist(change: (current: LessonRecord) => LessonRecord, { optimistic = true } = {}): Promise<LessonRecord | null> {
    setError("");
    if (optimistic) setLesson((current) => (current ? change(current) : current));
    pending.current += 1;
    const run = queue.current.then(async () => {
      try {
        const base = saved.current;
        if (!base) return null;
        const next = await lessons.save(change(base));
        saved.current = next;
        return next;
      } catch (e) {
        setError(`Couldn't save: ${(e as Error).message}`);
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

  if (loadError) {
    return (
      <main className={c("page narrow")}>
        <h1>Couldn't load this lesson</h1>
        <p className={c("error")}>{loadError}</p>
        <p><button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button> or <Link to="/lessons">go back to your lessons</Link>.</p>
      </main>
    );
  }
  if (lesson === undefined) return <main className={c("page")} />;
  if (lesson === null) {
    return (
      <main className={c("page narrow")}>
        <h1>Lesson not found</h1>
        <p className={c("muted")}>It may have been deleted. <Link to="/lessons">Back to your lessons</Link>.</p>
      </main>
    );
  }

  const editing = draft !== null;
  const view = draft ?? lesson;
  const updateItem = (id: string, change: Partial<PlanItem>) =>
    setDraft((d) => d && { ...d, plan: d.plan.map((item) => (item.id === id ? { ...item, ...change } : item)) });

  async function redo() {
    if (!lesson || !lesson.transcript) return;
    if (lesson.cleaned && !(await confirm({
      title: "Write the notes and plan again?",
      body: <p>They're written again from the transcript. Your edits to the notes will be replaced; plan items you've built tools for or checked off are kept.</p>,
      action: "Write them again",
    }))) return;
    const result = await cleanup.run(lesson.transcript);
    if (result) await persist((current) => applyDigest(current, result.digest, result.usage));
  }

  async function remove() {
    if (!lesson || !(await confirm({ title: `Delete "${lesson.title}"?`, body: <p>Tools built from it stay in your library.</p>, action: "Delete lesson" }))) return;
    try {
      await lessons.remove(lesson.id);
      // Its scores live on this device; take them with it.
      for (const score of await lessonScores(scores, lesson.id).catch(() => [])) await scores.remove(score.id).catch(() => {});
      navigate("/lessons");
    } catch (e) {
      setError(`Couldn't delete the lesson: ${(e as Error).message}. Try again.`);
    }
  }

  function build(item: PlanItem) {
    if (!lesson) return;
    const link: LessonLink = { lessonId: lesson.id, itemId: item.id, lessonTitle: lesson.title };
    const prompt = (item.toolIdea || [item.title, item.details].filter(Boolean).join(". ")).slice(0, 4_000);
    navigate("/new", { state: { prompt, lesson: lessonContext(lesson, item), lessonLink: link } });
  }

  async function makeRoutine() {
    if (!lesson) return;
    const routine = await routines.save(routineFromLesson(user.id, lesson));
    navigate(`/routines/${routine.id}`);
  }

  async function saveDraft() {
    if (!draft) return;
    const edited = { title: draft.title.trim() || lesson!.title, lessonDate: draft.lessonDate, notes: draft.notes, plan: draft.plan.filter((item) => item.title.trim()).slice(0, LESSON_LIMITS.planItems) };
    if (await persist((current) => ({ ...current, ...edited }))) setDraft(null);
  }

  return (
    <main className={c("page lesson")}>
      {dialog}
      <div className={c("tool-head")}>
        <div className={c("grow")}>
          <p className={c("crumbs")}><Link to="/lessons">Lessons</Link></p>
          {editing ? (
            <div className={c("lesson-fields")}>
              <label className={c("grow")}>
                <span>Title</span>
                <input type="text" maxLength={120} value={view.title} data-testid="edit-title" onChange={(e) => setDraft({ ...view, title: e.target.value })} />
              </label>
              <label>
                <span>Lesson date</span>
                <input type="date" value={view.lessonDate} onChange={(e) => e.target.value && setDraft({ ...view, lessonDate: e.target.value })} />
              </label>
            </div>
          ) : (
            <>
              <h1 data-testid="lesson-heading" data-help-private>{lesson.title}</h1>
              <p className={c("muted")}>{formatLessonDate(lesson.lessonDate)}</p>
            </>
          )}
        </div>
        <div className={c("row")}>
          {editing ? (
            <>
              <button type="button" className={c("primary")} data-testid="save-lesson" onClick={() => void saveDraft()}>Save</button>
              <button type="button" onClick={() => setDraft(null)}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" data-testid="edit-lesson" onClick={() => setDraft(structuredClone(lesson))}>Edit</button>
              {lesson.transcript && !cleanup.state.busy && !aiOff && (
                <button type="button" data-testid="redo-lesson" onClick={() => void redo()}>{lesson.cleaned ? "Redo with AI" : "Clean up with AI"}</button>
              )}
              {lesson.transcript && !aiOff && <AiOptions kind="assist" />}
              {cleanup.state.busy && <button type="button" onClick={cleanup.cancel}>Cancel</button>}
              <button type="button" className={c("danger")} onClick={() => void remove()}>Delete</button>
            </>
          )}
        </div>
      </div>
      <CleanupStatus state={cleanup.state} onReplace={cleanup.replaceRunning} />
      {lesson.transcript && !draft && !aiOff && <AiUsage kind="assist" />}
      {error && <p className={c("error")} role="alert">{error}</p>}

      {lesson.summary && !editing && <p className={c("instructions")} data-testid="lesson-summary" data-help-private>{lesson.summary}</p>}
      {lesson.topics.length > 0 && !editing && (
        <div className={c("row wrap")}>{lesson.topics.map((topic) => <span key={topic} className={c("tag")}>{topic}</span>)}</div>
      )}

      <section className={c("lesson-section")} aria-labelledby="plan-title">
        <div className={c("shelf-head")}>
          <h2 id="plan-title">Practice plan</h2>
          {editing && (
            <button type="button" disabled={view.plan.length >= LESSON_LIMITS.planItems} title={view.plan.length >= LESSON_LIMITS.planItems ? `A plan holds up to ${LESSON_LIMITS.planItems} items` : undefined}
              onClick={() => setDraft({ ...view, plan: [...view.plan, blankItem()] })}>Add item</button>
          )}
          {!editing && lesson.plan.some((item) => item.toolId || item.template) && (
            <button type="button" data-testid="make-routine" onClick={() => void makeRoutine()}>
              Make a practice routine ({lesson.plan.filter((item) => item.toolId || item.template).length} drills)
            </button>
          )}
        </div>
        {view.plan.length === 0 && !editing && (
          <p className={c("muted")}>
            {lesson.cleaned || aiOff ? "No practice items. Use Edit to add some." : "Clean up the lesson with AI to get a practice plan, or use Edit to write one."}
          </p>
        )}
        <ol className={c("plan")} data-testid="plan">
          {view.plan.map((item) =>
            editing ? (
              <li key={item.id} className={c("plan-item editing")}>
                <div className={c("lesson-fields")}>
                  <label className={c("grow")}>
                    <span>What to practice</span>
                    <input type="text" maxLength={120} value={item.title} onChange={(e) => updateItem(item.id, { title: e.target.value })} />
                  </label>
                  <label>
                    <span>Minutes a day</span>
                    <input type="number" min={1} max={240} value={item.minutes ?? ""} onChange={(e) => updateItem(item.id, { minutes: e.target.value ? Math.min(240, Math.max(1, Math.round(Number(e.target.value)))) : null })} />
                  </label>
                </div>
                <label>
                  <span>How</span>
                  <textarea rows={2} maxLength={1000} value={item.details} onChange={(e) => updateItem(item.id, { details: e.target.value })} />
                </label>
                <label>
                  <span>Tool to build for it</span>
                  <textarea rows={2} maxLength={800} value={item.toolIdea} placeholder="A metronome that…" onChange={(e) => updateItem(item.id, { toolIdea: e.target.value })} />
                </label>
                <div className={c("row")}>
                  <button type="button" className={c("danger")} onClick={() => setDraft({ ...view, plan: view.plan.filter((p) => p.id !== item.id) })}>Remove item</button>
                </div>
              </li>
            ) : (
              <li key={item.id} className={c("plan-item")}>
                <label className={c("plan-check")}>
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={`Practiced: ${item.title}`}
                    onChange={() => void persist((current) => ({ ...current, plan: current.plan.map((p) => (p.id === item.id ? { ...p, done: !item.done } : p)) }))}
                  />
                </label>
                <div className={c("plan-body")}>
                  <div className={c("plan-title")}>
                    <strong>{item.title}</strong>
                    {item.minutes !== null && <span className={c("tag")}>{item.minutes} min</span>}
                  </div>
                  {item.details && <p className={c("muted")} data-help-private>{item.details}</p>}
                  <div className={c("row wrap plan-actions")}>
                    {item.toolId && toolTitles.has(item.toolId) ? (
                      <Link to={`/t/${item.toolId}`} className={c("button primary")} data-testid="open-plan-tool">Practice with {toolTitles.get(item.toolId)}</Link>
                    ) : (
                      (item.toolIdea || !item.template) && !aiOff && (
                        <button type="button" data-testid="build-plan-tool" className={c(item.template ? "" : "primary")} onClick={() => build(item)}>
                          Build a tool for this
                        </button>
                      )
                    )}
                    {item.template && <Link to={`/templates/${item.template}`} className={c("button")} data-testid="open-plan-template">Use {templateTitle(item.template)}</Link>}
                  </div>
                </div>
              </li>
            ),
          )}
        </ol>
      </section>

      <section className={c("lesson-section")} aria-labelledby="notes-title">
        <h2 id="notes-title">Notes</h2>
        {editing ? (
          <textarea className={c("notes-editor")} rows={18} maxLength={40_000} value={view.notes} data-testid="edit-notes" onChange={(e) => setDraft({ ...view, notes: e.target.value })} />
        ) : lesson.notes ? (
          <Notes source={lesson.notes} />
        ) : (
          <p className={c("muted")}>No notes yet.</p>
        )}
      </section>

      {!editing && <VideoResources resources={lesson} kind="lesson" onChange={async (change) =>
        Boolean(await persist((current) => ({ ...current, ...change(current) }), { optimistic: false }))} />}

      {!editing && <LessonScores lessonId={lesson.id} className={c("lesson-section")} />}

      {lesson.transcript && lesson.transcript !== lesson.notes && (
        <details className={c("lesson-section transcript")}>
          <summary>Original transcript</summary>
          <pre data-help-private>{lesson.transcript}</pre>
        </details>
      )}
      {lesson.usage && <p className={c("muted small")}>Cleaned up with {lesson.usage.model}{lesson.usage.cost !== undefined ? ` · $${lesson.usage.cost.toFixed(3)}` : ""}</p>}
    </main>
  );
}
