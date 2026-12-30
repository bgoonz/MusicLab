import type { ProgressRepository } from "../../services/tools/progress";
import type { Theme, Tool } from "@practice-lab/protocol";
import { useEffect, useState } from "react";
import { t } from "../../i18n";
import { Modal } from "../../app/interaction/Modal";
import { classes } from "../../app/interaction/classes";
import { loadTemplate } from "../../library/templates/templates";
import { ToolFrame } from "../ToolFrame";
import { Button } from "../../ui";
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
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let live = true;
    void loadTemplate("chromatic-tuner").then((loaded) => {
      if (!live) return;
      if (loaded) setTool(loaded);
      else setMissing(true);
    });
    return () => {
      live = false;
    };
  }, []);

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
      {missing && <p>{t("The tuner couldn't be opened.")}</p>}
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
