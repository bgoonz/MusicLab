import type { ProgressRepository } from "../../services/tools/progress";
import type { Theme, Tool } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { Modal } from "../../app/interaction/dialogs/Modal";
import { classes } from "../../app/interaction/classes";
import { loadTemplate } from "../../library/templates/templates";
import { ToolFrame } from "../ToolFrame";
import { explainError } from "../../app/load-state";
import { Button, TryAgain } from "../../ui";
import styles from "../ToolFrame.module.css";

const c = classes(styles);

/** The chromatic tuner in a popup. Clicking the backdrop, or Close, dismisses it and stops its microphone. */
export function TunerDialog({
  theme,
  progress,
  onClose,
}: {
  theme: Theme;
  progress: ProgressRepository;
  onClose: () => void;
}) {
  const [tool, setTool] = useState<Tool | null>(null);
  /** Why it isn't here: its code couldn't be downloaded (an Error), or there is none. */
  const [failed, setFailed] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void loadTemplate("chromatic-tuner").then(
      (loaded) => {
        if (!live) return;
        setTool(loaded);
        setFailed(loaded ? null : "missing");
      },
      (error: unknown) => live && setFailed(error ?? "missing"),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <Modal
      className={c("tuner-dialog")}
      aria-labelledby="tuner-dialog-title"
      data-testid="tuner-dialog"
      onClose={onClose}
    >
      <div className={c("tuner-dialog-bar")}>
        <h2 id="tuner-dialog-title">{t("Tuner")}</h2>
        <Button size="sm" onClick={onClose}>
          {t("Close")}
        </Button>
      </div>
      {/* In the dialog: the page's own notice would lie behind it. */}
      {failed !== null && (
        <p role="alert">
          {t("The tuner couldn't be opened.")}{" "}
          {failed !== "missing" && (
            <>
              {explainError(failed)}{" "}
              <TryAgain size="sm" onRetry={() => setAttempt((n) => n + 1)} />
            </>
          )}
        </p>
      )}
      {tool && (
        <ToolFrame
          tool={tool}
          theme={theme}
          progress={progress}
          toolbar={false}
        />
      )}
    </Modal>
  );
}
