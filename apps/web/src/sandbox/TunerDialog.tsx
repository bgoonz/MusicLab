import type { ProgressRepository } from "../services/progress";
import type { Theme, Tool } from "@practice-lab/protocol";
import { useEffect, useRef, useState } from "react";
import { clickedDialogBackdrop } from "../app/dialog-backdrop";
import { classes } from "../app/classes";
import { loadTemplate } from "../library/templates";
import { ToolFrame } from "./ToolFrame";
import styles from "./ToolFrame.module.css";

const c = classes(styles);

/** The chromatic tuner in a popup. Clicking the backdrop, or Close, dismisses it and stops its microphone. */
export function TunerDialog({ theme, progress, onClose }: { theme: Theme; progress: ProgressRepository; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  useEffect(() => {
    let live = true;
    void loadTemplate("chromatic-tuner").then((loaded) => {
      if (!live) return;
      if (loaded) setTool(loaded);
      else setMissing(true);
    });
    return () => { live = false; };
  }, []);

  return (
    <dialog
      ref={ref}
      className={c("tuner-dialog")}
      aria-labelledby="tuner-dialog-title"
      data-testid="tuner-dialog"
      onClick={(event) => { if (clickedDialogBackdrop(event)) onClose(); }}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <div className={c("tuner-dialog-bar")}>
        <h2 id="tuner-dialog-title">Tuner</h2>
        <button type="button" onClick={onClose}>Close</button>
      </div>
      {missing && <p>The tuner couldn't be opened.</p>}
      {tool && <ToolFrame tool={tool} theme={theme} progress={progress} toolbar={false} />}
    </dialog>
  );
}
