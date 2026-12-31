import { useEffect, useId, useRef, useState } from "react";
import { explainActionError } from "../app/load-state";
import { useServices } from "../app/services";
import { useTheme } from "../app/theme";
import { showUndo } from "../app/undo";
import { t } from "../i18n";
import {
  lessonScores,
  LESSON_SCORE_MAX,
  scoreFromFile,
  type ScoreRecord,
} from "../services/scores";
import { ScoreFrame } from "./ScoreFrame";
import { Button, Notice, Section } from "../ui";
import styles from "./LessonPage.module.css";
import { FromMyFiles } from "../files/pick";

/** The scores a lesson takes: MusicXML. */
const LESSON_SCORE_ACCEPT =
  ".musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml";

/** Scores (MusicXML) attached to a lesson, shown whole. Kept on this device. */
export function LessonScores({
  lessonId,
  className,
}: {
  lessonId: string;
  className?: string;
}) {
  const heading = useId();
  const { scores, user } = useServices();
  const { theme } = useTheme();
  const input = useRef<HTMLInputElement>(null);
  const [list, setList] = useState<ScoreRecord[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void lessonScores(scores, lessonId).then(
      (found) => {
        if (active) {
          setList(found);
          setOpen((current) => current ?? found[0]?.id ?? null);
        }
      },
      () => {
        if (active) setList([]);
      },
    );
    return () => {
      active = false;
    };
  }, [scores, lessonId]);

  async function add(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const saved = await scores.save(
        await scoreFromFile(user.id, lessonId, file),
      );
      setList((current) => [...(current ?? []), saved]);
      setOpen(saved.id);
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "That score couldn't be added.",
      );
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(score: ScoreRecord) {
    setError("");
    try {
      await scores.remove(score.id);
    } catch (problem) {
      setError(explainActionError(t("Couldn't remove the score."), problem));
      return;
    }
    setList((current) => (current ?? []).filter((s) => s.id !== score.id));
    if (open === score.id) setOpen(null);
    showUndo({
      message: t('Removed "{name}".', { name: score.title }),
      onUndo: async () => {
        await scores.save(score);
        setList((current) =>
          [...(current ?? []).filter((s) => s.id !== score.id), score].sort(
            (a, b) => a.createdAt - b.createdAt,
          ),
        );
      },
    });
  }

  const full = (list?.length ?? 0) >= LESSON_SCORE_MAX;
  return (
    <Section
      className={className}
      title="Scores"
      headingId={heading}
      data-testid="lesson-scores"
      action={
        <>
          <Button
            disabled={busy || full}
            onClick={() => input.current?.click()}
            data-testid="add-score"
          >
            {busy ? "Reading the score…" : "Add a score"}
          </Button>
          <input
            ref={input}
            type="file"
            hidden
            data-testid="score-file"
            accept={LESSON_SCORE_ACCEPT}
            onChange={(event) => void add(event.target.files?.[0])}
          />
          <FromMyFiles
            accept={LESSON_SCORE_ACCEPT}
            testId="score-from-my-files"
            size="md"
            disabled={busy || full}
            onFile={(file) => void add(file)}
          />
        </>
      }
    >
      {error && (
        <Notice tone="bad" role="alert">
          {error}
        </Notice>
      )}
      {list && !list.length && !error && (
        <p className="muted small">
          Export MusicXML (.musicxml or .mxl) from MuseScore, Sibelius, Finale
          or Dorico and add it to see the whole score here. Scores stay on this
          device.
        </p>
      )}
      {list?.map((score) => (
        <div key={score.id} className={styles["score-item"]}>
          <div className="row wrap spread">
            <button
              type="button"
              aria-expanded={open === score.id}
              onClick={() => setOpen(open === score.id ? null : score.id)}
              data-help-private
            >
              {score.title}
            </button>
            <span className="row wrap">
              <span className="muted small" data-help-private>
                {score.fileName}
              </span>
              <button
                type="button"
                onClick={() => void remove(score)}
                aria-label={`Remove ${score.title}`}
                data-help-name="Remove"
              >
                Remove
              </button>
            </span>
          </div>
          {open === score.id && (
            <div data-help-private>
              <ScoreFrame xml={score.xml} title={score.title} theme={theme} />
            </div>
          )}
        </div>
      ))}
      {list && list.length > 0 && (
        <p className="muted small">
          Scores stay on this device; they aren't synced to your account.
        </p>
      )}
    </Section>
  );
}
