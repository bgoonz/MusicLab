import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useServices } from "../app/services";
import { TEMPLATES } from "../library/templates";
import { applyDigest, newPlanItemId, type LessonRecord, type PlanItem } from "../services/lessons";
import { routineFromLesson } from "../services/routines";
import { formatLessonDate } from "./LessonsPage";
import { Notes } from "./Notes";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";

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
  const { lessons, tools, routines, user } = useServices();
  const navigate = useNavigate();
  const cleanup = useLessonCleanup();
  const [lesson, setLesson] = useState<LessonRecord | null | undefined>(undefined);
  const [draft, setDraft] = useState<LessonRecord | null>(null);
  const [toolTitles, setToolTitles] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState("");

  useEffect(() => {
    if (!lessonId) return;
    void lessons.get(lessonId).then(setLesson);
  }, [lessonId, lessons]);

  // Titles of the tools the plan links to, and which of them still exist.
  useEffect(() => {
    void tools.list().then((list) => setToolTitles(new Map(list.map((t) => [t.id, t.title]))));
  }, [tools]);

  async function persist(next: LessonRecord) {
    setError("");
    const before = lesson;
    setLesson(next); // show the change right away
    try {
      const saved = await lessons.save(next);
      setLesson(saved);
      return saved;
    } catch (e) {
      setLesson(before);
      setError(`Couldn't save: ${(e as Error).message}`);
      return null;
    }
  }

  if (lesson === undefined) return <main className="page" />;
  if (lesson === null) {
    return (
      <main className="page narrow">
        <h1>Lesson not found</h1>
        <p className="muted">It may have been deleted. <Link to="/lessons">Back to your lessons</Link>.</p>
      </main>
    );
  }

  const editing = draft !== null;
  const view = draft ?? lesson;
  const updateItem = (id: string, change: Partial<PlanItem>) =>
    setDraft((d) => d && { ...d, plan: d.plan.map((item) => (item.id === id ? { ...item, ...change } : item)) });

  async function redo() {
    if (!lesson || !lesson.transcript) return;
    if (lesson.cleaned && !window.confirm("Write the notes and plan again from the transcript? Your edits to the notes will be replaced. Plan items you've built tools for or checked off are kept.")) return;
    const result = await cleanup.run(lesson.transcript);
    if (result) await persist(applyDigest(lesson, result.digest, result.usage));
  }

  async function remove() {
    if (!lesson || !window.confirm(`Delete "${lesson.title}"? Tools built from it stay in your library.`)) return;
    await lessons.remove(lesson.id);
    navigate("/lessons");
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
    const cleaned = { ...draft, title: draft.title.trim() || lesson!.title, plan: draft.plan.filter((item) => item.title.trim()) };
    if (await persist(cleaned)) setDraft(null);
  }

  return (
    <main className="page lesson">
      <div className="tool-head">
        <div className="grow">
          <p className="crumbs"><Link to="/lessons">Lessons</Link></p>
          {editing ? (
            <div className="lesson-fields">
              <label className="grow">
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
              <h1 data-testid="lesson-heading">{lesson.title}</h1>
              <p className="muted">{formatLessonDate(lesson.lessonDate)}</p>
            </>
          )}
        </div>
        <div className="row">
          {editing ? (
            <>
              <button type="button" className="primary" data-testid="save-lesson" onClick={() => void saveDraft()}>Save</button>
              <button type="button" onClick={() => setDraft(null)}>Cancel</button>
            </>
          ) : (
            <>
              <button type="button" data-testid="edit-lesson" onClick={() => setDraft(structuredClone(lesson))}>Edit</button>
              {lesson.transcript && !cleanup.state.busy && (
                <button type="button" data-testid="redo-lesson" onClick={() => void redo()}>{lesson.cleaned ? "Redo with AI" : "Clean up with AI"}</button>
              )}
              {cleanup.state.busy && <button type="button" onClick={cleanup.cancel}>Cancel</button>}
              <button type="button" className="danger" onClick={() => void remove()}>Delete</button>
            </>
          )}
        </div>
      </div>
      <CleanupStatus state={cleanup.state} />
      {error && <p className="error" role="alert">{error}</p>}

      {lesson.summary && !editing && <p className="instructions" data-testid="lesson-summary">{lesson.summary}</p>}
      {lesson.topics.length > 0 && !editing && (
        <div className="row wrap">{lesson.topics.map((topic) => <span key={topic} className="tag">{topic}</span>)}</div>
      )}

      <section className="lesson-section" aria-labelledby="plan-title">
        <div className="shelf-head">
          <h2 id="plan-title">Practice plan</h2>
          {editing && <button type="button" onClick={() => setDraft({ ...view, plan: [...view.plan, blankItem()] })}>Add item</button>}
          {!editing && lesson.plan.some((item) => item.toolId || item.template) && (
            <button type="button" data-testid="make-routine" onClick={() => void makeRoutine()}>
              Make a practice routine ({lesson.plan.filter((item) => item.toolId || item.template).length} drills)
            </button>
          )}
        </div>
        {view.plan.length === 0 && !editing && (
          <p className="muted">
            {lesson.cleaned ? "No practice items. Use Edit to add some." : "Clean up the lesson with AI to get a practice plan, or use Edit to write one."}
          </p>
        )}
        <ol className="plan" data-testid="plan">
          {view.plan.map((item) =>
            editing ? (
              <li key={item.id} className="plan-item editing">
                <div className="lesson-fields">
                  <label className="grow">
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
                <div className="row">
                  <button type="button" className="danger" onClick={() => setDraft({ ...view, plan: view.plan.filter((p) => p.id !== item.id) })}>Remove item</button>
                </div>
              </li>
            ) : (
              <li key={item.id} className={`plan-item${item.done ? " done" : ""}`}>
                <label className="plan-check">
                  <input
                    type="checkbox"
                    checked={item.done}
                    aria-label={`Practiced: ${item.title}`}
                    onChange={() => void persist({ ...lesson, plan: lesson.plan.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p)) })}
                  />
                </label>
                <div className="plan-body">
                  <div className="plan-title">
                    <strong>{item.title}</strong>
                    {item.minutes !== null && <span className="tag">{item.minutes} min</span>}
                  </div>
                  {item.details && <p className="muted">{item.details}</p>}
                  <div className="row wrap plan-actions">
                    {item.toolId && toolTitles.has(item.toolId) ? (
                      <Link to={`/t/${item.toolId}`} className="button primary" data-testid="open-plan-tool">Practice with {toolTitles.get(item.toolId)}</Link>
                    ) : (
                      (item.toolIdea || !item.template) && (
                        <button type="button" data-testid="build-plan-tool" className={item.template ? "" : "primary"} onClick={() => build(item)}>
                          Build a tool for this
                        </button>
                      )
                    )}
                    {item.template && <Link to={`/templates/${item.template}`} className="button" data-testid="open-plan-template">Use {templateTitle(item.template)}</Link>}
                  </div>
                </div>
              </li>
            ),
          )}
        </ol>
      </section>

      <section className="lesson-section" aria-labelledby="notes-title">
        <h2 id="notes-title">Notes</h2>
        {editing ? (
          <textarea className="notes-editor" rows={18} maxLength={40_000} value={view.notes} data-testid="edit-notes" onChange={(e) => setDraft({ ...view, notes: e.target.value })} />
        ) : lesson.notes ? (
          <Notes source={lesson.notes} />
        ) : (
          <p className="muted">No notes yet.</p>
        )}
      </section>

      {lesson.transcript && lesson.cleaned && (
        <details className="lesson-section transcript">
          <summary>Original transcript</summary>
          <pre>{lesson.transcript}</pre>
        </details>
      )}
      {lesson.usage && <p className="muted small">Cleaned up with {lesson.usage.model}{lesson.usage.cost !== undefined ? ` · $${lesson.usage.cost.toFixed(3)}` : ""}</p>}
    </main>
  );
}
