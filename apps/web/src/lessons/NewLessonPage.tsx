import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { newLesson, today } from "../services/lessons/lessons";
import { tidyTranscript } from "./transcript";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";
import { usePageMeta } from "../app/page-meta";
import { AiOptions } from "../app/ai/AiOptions";
import { AiUsage } from "../app/ai/free-ai";
import { useAiOff } from "../app/settings/settings";
import { classes } from "../app/interaction/classes";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { Button, Dictation, Field, FieldRow, Notice, PageHeader } from "../ui";
import styles from "./NewLessonPage.module.css";
import { lessonsScene } from "../art/scenes";

const c = classes(styles);

/** Paste a lesson transcript or notes; AI turns it into clean notes and a practice plan. */
export function NewLessonPage() {
  usePageMeta(
    "New lesson | Practice Lab",
    "Turn a lesson transcript into notes and a practice plan.",
    { index: false },
  );
  const { lessons, user, auth } = useServices();
  const navigate = useNavigate();
  const cleanup = useLessonCleanup();
  const aiOff = useAiOff();
  // A transcript handed over by another page (a live lesson's "Edit first").
  const handed = (useLocation().state ?? {}) as {
    transcript?: string;
    title?: string;
    lessonDate?: string;
  };
  const [transcript, setTranscript] = useState(() =>
    typeof handed.transcript === "string" ? handed.transcript : "",
  );
  const [title, setTitle] = useState(() =>
    typeof handed.title === "string" ? handed.title.slice(0, 120) : "",
  );
  const [lessonDate, setLessonDate] = useState(() =>
    typeof handed.lessonDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(handed.lessonDate)
      ? handed.lessonDate
      : today(),
  );
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  /** Only the most recently chosen file is used, even if an earlier one finishes reading later. */
  const fileRequest = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const tooLong = transcript.length > LESSON_LIMITS.transcript;
  // The form is locked while cleaning up and saving, so what's shown is what gets saved, once.
  const busy = saving || cleanup.state.busy;
  const canSave = transcript.trim().length > 0 && !tooLong && !busy;
  // A pasted transcript isn't kept until Save; leaving first asks (the lesson is saved by then if saving).
  const { dialog: leaveDialog } = useLeaveWarning(
    transcript.trim().length > 0 && !saving,
  );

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
      const lesson = await lessons.save(
        newLesson({
          ownerId: user.id,
          transcript: text,
          lessonDate,
          title,
          digest: result?.digest,
          usage: result?.usage,
        }),
      );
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
    if (!title)
      setTitle(
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .slice(0, 120),
      );
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <main className={c("page lesson-new")}>
      {leaveDialog}
      <PageHeader
        art={lessonsScene}
        crumbs={[{ label: "Lessons", to: "/lessons" }]}
        title="Add a lesson"
        lede={
          aiOff
            ? "Paste a transcript or your notes."
            : "Paste a transcript or your notes. AI turns it into tidy notes and a practice plan."
        }
      />

      <FieldRow>
        <Field label="Lesson date" className={c("date-field")}>
          <input
            type="date"
            disabled={busy}
            value={lessonDate}
            max={today()}
            onChange={(event) => setLessonDate(event.target.value || today())}
          />
        </Field>
        <Field
          label={
            <>
              Title{" "}
              <span className={c("muted")}>
                {aiOff ? "(optional)" : "(optional, AI suggests one)"}
              </span>
            </>
          }
          className={c("title-field")}
        >
          <input
            type="text"
            disabled={busy}
            maxLength={120}
            value={title}
            placeholder="Guitar with Sam: barre chords"
            data-testid="lesson-title"
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
      </FieldRow>

      <label className={c("field lesson-paste")}>
        <span className={c("row spread field-label")}>
          <span>Transcript or notes</span>
          <Button variant="link" onClick={() => fileInput.current?.click()}>
            Open a text or caption file
          </Button>
        </span>
        <Dictation
          value={transcript}
          onChange={setTranscript}
          label="Speak your notes"
          disabled={busy}
        >
          <textarea
            disabled={busy}
            data-testid="lesson-transcript"
            aria-label="Transcript or notes"
            rows={14}
            value={transcript}
            placeholder={
              "Teacher: okay so today let's look at the um the B flat major scale two octaves…\nStudent: from the low B flat?\n…"
            }
            onChange={(event) => setTranscript(event.target.value)}
          />
        </Dictation>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".txt,.vtt,.srt,.md,text/plain,text/vtt"
          data-testid="lesson-file"
          onChange={(event) => void openFile(event.target.files?.[0])}
        />
        <span className={c(`small ${tooLong ? "error" : "muted"}`)}>
          {transcript.length.toLocaleString()} /{" "}
          {LESSON_LIMITS.transcript.toLocaleString()} characters
          {tooLong &&
            ". That's longer than a lesson usually is; split it into parts."}
        </span>
      </label>

      <div className={c("row")}>
        {cleanup.state.busy ? (
          <Button onClick={cleanup.cancel}>Cancel</Button>
        ) : (
          <>
            {!aiOff && (
              <Button
                variant="primary"
                data-testid="lesson-cleanup"
                disabled={!canSave}
                onClick={() => void save(true)}
              >
                Clean up with AI
              </Button>
            )}
            {!aiOff && <AiOptions kind="assist" />}
            <Button
              variant={aiOff ? "primary" : "secondary"}
              data-testid="lesson-save-raw"
              disabled={!canSave}
              onClick={() => void save(false)}
            >
              {aiOff ? "Save lesson" : "Save without AI"}
            </Button>
          </>
        )}
        <CleanupStatus
          state={cleanup.state}
          onReplace={cleanup.replaceRunning}
        />
      </div>
      {saveError && (
        <Notice tone="bad" role="alert">
          {saveError}
        </Notice>
      )}
      <AiUsage kind="assist" />
      <p className={c("muted small")}>
        The lesson is saved{" "}
        {!user.isGuest
          ? "to your account"
          : auth.canSignIn
            ? "on this device (sign in to keep it in your account)"
            : "on this device"}
        .
        {aiOff
          ? ""
          : " With AI cleanup, the text is sent to OpenRouter and the model you chose."}
      </p>
    </main>
  );
}
