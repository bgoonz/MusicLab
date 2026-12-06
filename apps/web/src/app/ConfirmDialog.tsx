import { clickedDialogBackdrop } from "./dialog-backdrop";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { classes } from "./classes";
import styles from "./ConfirmDialog.module.css";

const c = classes(styles);

export interface ConfirmRequest {
  title: string;
  body: ReactNode;
  /** The destructive action's label, e.g. "Delete all lessons". */
  action: string;
  /** When set, the action stays disabled until this word is typed (for deleting the account). */
  typeToConfirm?: string;
  /** "primary" for an action that doesn't remove anything (publish, start recording); default "danger". */
  tone?: "danger" | "primary";
}

/**
 * A modal confirmation, replacing window.confirm and window.prompt: it says exactly what will happen
 * (for a delete, what will go), puts Cancel first and focused, and can require typing a word.
 *
 * const { confirm, dialog } = useConfirm(); … if (await confirm({...})) …; render {dialog}.
 */
export function useConfirm() {
  const [request, setRequest] = useState<(ConfirmRequest & { resolve: (ok: boolean) => void }) | null>(null);

  const confirm = useCallback((next: ConfirmRequest) => new Promise<boolean>((resolve) => setRequest({ ...next, resolve })), []);

  const close = useCallback((ok: boolean) => {
    setRequest((current) => {
      current?.resolve(ok);
      return null;
    });
  }, []);

  const dialog = request ? <ConfirmDialog request={request} onClose={close} /> : null;
  return { confirm, dialog };
}

function ConfirmDialog({ request, onClose }: { request: ConfirmRequest; onClose: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [typed, setTyped] = useState("");
  const ready = !request.typeToConfirm || typed.trim() === request.typeToConfirm;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    cancelButton.current?.focus();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog
      ref={ref}
      className={c("confirm-dialog")}
      aria-labelledby="confirm-title"
      data-testid="confirm-dialog"
      onClick={(event) => { if (clickedDialogBackdrop(event)) onClose(false); }}
      onCancel={(event) => { event.preventDefault(); onClose(false); }}
    >
      <form method="dialog" onSubmit={(event) => { event.preventDefault(); if (ready) onClose(true); }}>
        <h2 id="confirm-title">{request.title}</h2>
        <div className={c("confirm-body")}>{request.body}</div>
        {request.typeToConfirm && (
          <label className={c("confirm-type")}>
            <span>Type <strong>{request.typeToConfirm}</strong> to confirm</span>
            <input type="text" autoComplete="off" spellCheck={false} value={typed} data-testid="confirm-input" onChange={(event) => setTyped(event.target.value)} />
          </label>
        )}
        <div className={c("row confirm-actions")}>
          <button ref={cancelButton} type="button" onClick={() => onClose(false)} data-testid="confirm-cancel">Cancel</button>
          <button type="submit" className={c(request.tone ?? "danger")} disabled={!ready} data-testid="confirm-ok">{request.action}</button>
        </div>
      </form>
    </dialog>
  );
}
