import { LESSON_LIMITS } from "@practice-lab/protocol";
import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useServices } from "../app/services";
import { newLesson, today } from "../services/lessons/lessons";
import { fileText, tidyTranscript } from "./transcript";
import { CleanupStatus, useLessonCleanup } from "./useCleanup";
import { usePageMeta } from "../app/page-meta";
import { AiOptions } from "../app/ai/AiOptions";
import { AiUsage } from "../app/ai/free-ai";
import { useAiOff } from "../app/settings/settings";
import { classes } from "../app/interaction/classes";
import { useLeaveWarning } from "../app/frame/leave-warning";
import { explainActionError } from "../app/load-state";
import { showUndo } from "../app/interaction/undo-and-retry/undo";
import { sentOrQueued } from "../services/firestore/queued-write";
import { t, intlLocale } from "../i18n";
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
    /** The live room's own lesson id, so the room isn't saved a second time. */
    lessonId?: string;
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
  const transcriptNow = useRef(transcript);
  transcriptNow.current = transcript;
  const titleNow = useRef(title);
  titleNow.current = title;
  const tooLong = transcript.length > LESSON_LIMITS.transcript;
  // The form is locked while cleaning up and saving, so what's shown is what gets saved, once.
  const busy = saving || cleanup.state.busy;
  const canSave = transcript.trim().length > 0 && !tooLong && !busy;
  // A pasted transcript isn't kept until the lesson is saved, which comes after the AI: leaving first asks.
  // Going on to the saved lesson isn't a link, so it doesn't ask.
  const { dialog: leaveDialog } = useLeaveWarning(transcript.trim().length > 0);
  /** The AI's notes, kept until they are saved: a save that failed doesn't cost a second request. */
  const digested = useRef<{
    text: string;
    result: NonNullable<Awaited<ReturnType<typeof cleanup.run>>>;
  } | null>(null);

  async function save(withAi: boolean, replace = false) {
    if (saving) return;
    setSaving(true);
    try {
      await saveOnce(withAi, replace);
    } finally {
      setSaving(false);
    }
  }

  async function saveOnce(withAi: boolean, replace: boolean) {
    setSaveError("");
    const text = transcript.trim();
    const result = withAi
      ? digested.current?.text === text
        ? digested.current.result
        : await cleanup.run(text, replace)
      : null;
    if (withAi && !result) return;
    if (result) digested.current = { text, result };
    try {
      const fresh = newLesson({
        ownerId: user.id,
        transcript: text,
        lessonDate,
        title,
        digest: result?.digest,
        usage: result?.usage,
      });
      // Only when that lesson is known not to be there: offline, or with one there, this is saved beside it.
      const free =
        typeof handed.lessonId === "string" &&
        handed.lessonId.startsWith("lesson-live-") &&
        (await lessons.get(handed.lessonId).catch(() => undefined)) === null;
      const lesson = free ? { ...fresh, id: handed.lessonId! } : fresh;
      await sentOrQueued(lessons.save(lesson));
      navigate(`/lessons/${lesson.id}`);
    } catch (error) {
      setSaveError(explainActionError(t("Couldn't save the lesson."), error));
    }
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    // Now, so the same file can be chosen again after it couldn't be read.
    if (fileInput.current) fileInput.current.value = "";
    setSaveError("");
    const request = ++fileRequest.current;
    let text: string | null;
    try {
      text = fileText(new Uint8Array(await file.arrayBuffer()));
    } catch {
      if (request === fileRequest.current)
        setSaveError("Couldn't read that file.");
      return;
    }
    if (request !== fileRequest.current) return;
    if (text === null) {
      setSaveError(
        "That isn't a text file. Open it, copy the words and paste them here.",
      );
      return;
    }
    const before = transcriptNow.current;
    setTranscript(tidyTranscript(text));
    const named = titleNow.current
      ? null
      : file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .slice(0, 120);
    if (named !== null) setTitle(named);
    if (before.trim())
      showUndo({
        message: "The file replaced what was in the box.",
        onUndo: () => {
          setTranscript(before);
          // The file's name goes with it, unless the title was changed since.
          setTitle((now) => (now === named ? "" : now));
        },
      });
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

      {/* Not one <label> around it all: pressing the words would press the button inside. */}
      <div className={c("field lesson-paste")}>
        <span className={c("row spread field-label")}>
          <label htmlFor="lesson-transcript">Transcript or notes</label>
          <Button
            variant="link"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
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
            id="lesson-transcript"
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
          {transcript.length.toLocaleString(intlLocale())} /{" "}
          {LESSON_LIMITS.transcript.toLocaleString(intlLocale())} characters
          {tooLong &&
            ". That's longer than a lesson usually is; split it into parts."}
        </span>
      </div>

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
          onReplace={() => void save(true, true)}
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
