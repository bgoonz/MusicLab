import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { newLesson, today } from "../services/lessons";
import { tidyTranscript } from "./transcript";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";
import { usePageMeta } from "../app/page-meta";
import { AiOptions } from "../app/AiOptions";
import { AiUsage } from "../app/free-ai";
import { useAiOff } from "../app/settings";
import { classes } from "../app/classes";
import styles from "./NewLessonPage.module.css";

const c = classes(styles);

/** Paste a lesson transcript or notes; AI turns it into clean notes and a practice plan. */
export function NewLessonPage() {
  usePageMeta("New lesson | Practice Lab", "Turn a lesson transcript into notes and a practice plan.", { index: false });
  const { lessons, user, auth } = useServices();
  const navigate = useNavigate();
  const cleanup = useLessonCleanup();
  const aiOff = useAiOff();
  // A transcript handed over by another page (a live lesson's "Edit first").
  const handed = (useLocation().state ?? {}) as { transcript?: string; title?: string; lessonDate?: string };
  const [transcript, setTranscript] = useState(() => (typeof handed.transcript === "string" ? handed.transcript : ""));
  const [title, setTitle] = useState(() => (typeof handed.title === "string" ? handed.title.slice(0, 120) : ""));
  const [lessonDate, setLessonDate] = useState(() => (typeof handed.lessonDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(handed.lessonDate) ? handed.lessonDate : today()));
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  /** Only the most recently chosen file is used, even if an earlier one finishes reading later. */
  const fileRequest = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const tooLong = transcript.length > LESSON_LIMITS.transcript;
  // The form is locked while cleaning up and saving, so what's shown is what gets saved, once.
  const busy = saving || cleanup.state.busy;
  const canSave = transcript.trim().length > 0 && !tooLong && !busy;

  async function save(withAi: boolean) {
    if (saving) return;
    setSaving(true);
    try {
      await saveOnce(withAi);
    } finally {
      setSaving(false);
    }
  }

  async function saveOnce(withAi: boolean) {
    setSaveError("");
    const text = transcript.trim();
    const result = withAi ? await cleanup.run(text) : null;
    if (withAi && !result) return;
    try {
      const lesson = await lessons.save(newLesson({ ownerId: user.id, transcript: text, lessonDate, title, digest: result?.digest, usage: result?.usage }));
      navigate(`/lessons/${lesson.id}`);
    } catch (error) {
      setSaveError(`Couldn't save the lesson: ${(error as Error).message}`);
    }
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    const request = ++fileRequest.current;
    const text = await file.text();
    if (request !== fileRequest.current) return;
    setTranscript(tidyTranscript(text));
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 120));
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <main className={c("page lesson-new")}>
      <div>
        <p className={c("crumbs")}><Link to="/lessons">Lessons</Link></p>
        <h1>Add a lesson</h1>
        <p className={c("muted")}>
          Paste a transcript of your lesson (from Zoom, a voice recorder or a transcription app) or your own notes.{" "}
          {aiOff
            ? "Save it as it is, then add what to practice yourself with Edit."
            : "AI cleans it up into organized notes and a practice plan, and you can build a practice tool for anything in the plan."}
        </p>
      </div>

      <div className={c("lesson-fields")}>
        <label>
          <span>Lesson date</span>
          <input type="date" disabled={busy} value={lessonDate} max={today()} onChange={(event) => setLessonDate(event.target.value || today())} />
        </label>
        <label className={c("grow")}>
          <span>Title <span className={c("muted")}>(optional, AI suggests one)</span></span>
          <input type="text" disabled={busy} maxLength={120} value={title} placeholder="Guitar with Sam: barre chords" data-testid="lesson-title" onChange={(event) => setTitle(event.target.value)} />
        </label>
      </div>

      <label className={c("lesson-paste")}>
        <span className={c("row spread")}>
          <span>Transcript or notes</span>
          <button type="button" className={c("link")} onClick={() => fileInput.current?.click()}>Open a text or caption file</button>
        </span>
        <textarea
          disabled={busy}
          data-testid="lesson-transcript"
          rows={14}
          value={transcript}
          placeholder={"Teacher: okay so today let's look at the um the B flat major scale two octaves…\nStudent: from the low B flat?\n…"}
          onChange={(event) => setTranscript(event.target.value)}
        />
        <input ref={fileInput} type="file" hidden accept=".txt,.vtt,.srt,.md,text/plain,text/vtt" data-testid="lesson-file" onChange={(event) => void openFile(event.target.files?.[0])} />
        <span className={c(`small ${tooLong ? "error" : "muted"}`)}>
          {transcript.length.toLocaleString()} / {LESSON_LIMITS.transcript.toLocaleString()} characters
          {tooLong && ". That's longer than a lesson usually is; split it into parts."}
        </span>
      </label>

      <div className={c("row")}>
        {cleanup.state.busy ? (
          <button type="button" onClick={cleanup.cancel}>Cancel</button>
        ) : (
          <>
            {!aiOff && (
              <button type="button" className={c("primary")} data-testid="lesson-cleanup" disabled={!canSave} onClick={() => void save(true)}>
                Clean up with AI
              </button>
            )}
            {!aiOff && <AiOptions kind="assist" />}
            <button type="button" className={c(aiOff ? "primary" : "")} data-testid="lesson-save-raw" disabled={!canSave} onClick={() => void save(false)}>{aiOff ? "Save lesson" : "Save without AI"}</button>
          </>
        )}
        <CleanupStatus state={cleanup.state} onReplace={cleanup.replaceRunning} />
      </div>
      {saveError && <p className={c("error")} role="alert">{saveError}</p>}
      <AiUsage kind="assist" />
      <p className={c("muted small")}>
        The lesson is saved {!user.isGuest ? "to your account" : auth.canSignIn ? "on this device (sign in to keep it in your account)" : "on this device"}.{aiOff ? "" : " With AI cleanup, the text is sent to OpenRouter and the model you chose."}
      </p>
    </main>
  );
}
