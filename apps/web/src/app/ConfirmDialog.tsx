import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { classes } from "./classes";
import { Modal } from "./Modal";
import { Button } from "../ui";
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
  /** A text box for a note that goes with the action (a warning shown to a publisher); `ask` returns it. */
  note?: { label: string; initial?: string; max?: number };
}

/**
 * A modal confirmation, replacing window.confirm and window.prompt: it says exactly what will happen
 * (for a delete, what will go), puts Cancel first and focused, and can require typing a word.
 *
 * const { confirm, dialog } = useConfirm(); … if (await confirm({...})) …; render {dialog}.
 * With a `note`, `ask({...})` resolves to the note typed (null on Cancel), replacing window.prompt.
 */
export function useConfirm() {
  const [request, setRequest] = useState<(ConfirmRequest & { resolve: (ok: boolean, note: string) => void }) | null>(null);

  const confirm = useCallback((next: ConfirmRequest) => new Promise<boolean>((resolve) => setRequest({ ...next, resolve: (ok) => resolve(ok) })), []);
  const ask = useCallback((next: ConfirmRequest & { note: NonNullable<ConfirmRequest["note"]> }) =>
    new Promise<string | null>((resolve) => setRequest({ ...next, resolve: (ok, note) => resolve(ok ? note : null) })), []);

  const close = useCallback((ok: boolean, note = "") => {
    setRequest((current) => {
      current?.resolve(ok, note);
      return null;
    });
  }, []);

  const dialog = request ? <ConfirmDialog request={request} onClose={close} /> : null;
  return { confirm, ask, dialog };
}

function ConfirmDialog({ request, onClose }: { request: ConfirmRequest; onClose: (ok: boolean, note?: string) => void }) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState(request.note?.initial ?? "");
  const ready = !request.typeToConfirm || typed.trim() === request.typeToConfirm;

  // Runs after the Modal has opened (a child's effects run first), so Cancel keeps the focus.
  useEffect(() => { cancelButton.current?.focus(); }, []);

  return (
    <Modal className={c("confirm-dialog")} aria-labelledby="confirm-title" data-testid="confirm-dialog" onClose={() => onClose(false)}>
      <form method="dialog" onSubmit={(event) => { event.preventDefault(); if (ready) onClose(true, note); }}>
        <h2 id="confirm-title">{request.title}</h2>
        <div className={c("confirm-body")}>{request.body}</div>
        {request.note && (
          <label className={c("confirm-type")}>
            <span>{request.note.label}</span>
            <textarea rows={3} maxLength={request.note.max} value={note} data-testid="confirm-note" onChange={(event) => setNote(event.target.value)} />
          </label>
        )}
        {request.typeToConfirm && (
          <label className={c("confirm-type")}>
            <span>Type <strong>{request.typeToConfirm}</strong> to confirm</span>
            <input type="text" autoComplete="off" spellCheck={false} value={typed} data-testid="confirm-input" onChange={(event) => setTyped(event.target.value)} />
          </label>
        )}
        <div className={c("row confirm-actions")}>
          <button ref={cancelButton} type="button" onClick={() => onClose(false)} data-testid="confirm-cancel">Cancel</button>
          <Button type="submit" variant={request.tone ?? "danger"} disabled={!ready} data-testid="confirm-ok">{request.action}</Button>
        </div>
      </form>
    </Modal>
  );
}
