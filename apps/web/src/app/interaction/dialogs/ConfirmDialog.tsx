import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { classes } from "../classes";
import { Modal } from "./Modal";
import { Button } from "../../../ui";
import { ConfirmQueue, type PendingQuestion } from "./confirm-queue";
import { feel } from "../../../services/sound/haptics";
import styles from "./ConfirmDialog.module.css";
import { t } from "../../../i18n";
import { Sentence } from "../../text/RichText";

const c = classes(styles);

export interface ConfirmRequest {
  title: string;
  /** The title names something of the musician's (a file, a lesson), so page help doesn't read it. */
  privateTitle?: boolean;
  body: ReactNode;
  /** The destructive action's label, e.g. "Delete all lessons". */
  action: string;
  /** When set, the action stays disabled until this word is typed (for deleting the account). */
  typeToConfirm?: string;
  /** "primary" for an action that doesn't remove anything (publish, start recording); default "danger". */
  tone?: "danger" | "primary";
  /** A text box for a note that goes with the action (a warning shown to a publisher); `ask` returns it. */
  note?: { label: string; initial?: string; max?: number };
  /** A second choice beside the action (e.g. "Replace" beside "Keep both"); `choose` tells which. */
  other?: string;
}

/**
 * A modal confirmation, replacing window.confirm and window.prompt: it says exactly what will happen
 * (for a delete, what will go), puts Cancel first and focused, and can require typing a word.
 *
 * const { confirm, dialog } = useConfirm(); … if (await confirm({...})) …; render {dialog}.
 * With a `note`, `ask({...})` resolves to the note typed (null on Cancel), replacing window.prompt.
 */
export function useConfirm() {
  const [shown, setShown] = useState<PendingQuestion<ConfirmRequest> | null>(
    null,
  );
  // Questions wait their turn: a second one never replaces (and strands) the first.
  const [queue] = useState(() => new ConfirmQueue<ConfirmRequest>(setShown));
  // Leaving the page answers "no" to anything still waiting.
  useEffect(() => {
    queue.open();
    return () => queue.dispose();
  }, [queue]);

  const confirm = useCallback(
    (next: ConfirmRequest) =>
      new Promise<boolean>((resolve) => queue.add(next, (ok) => resolve(ok))),
    [queue],
  );
  const ask = useCallback(
    (next: ConfirmRequest & { note: NonNullable<ConfirmRequest["note"]> }) =>
      new Promise<string | null>((resolve) =>
        queue.add(next, (ok, note) => resolve(ok ? note : null)),
      ),
    [queue],
  );

  /** A question with two choices: "action", "other", or null for Cancel. */
  const choose = useCallback(
    (next: ConfirmRequest & { other: string }) =>
      new Promise<"action" | "other" | null>((resolve) =>
        queue.add(next, (ok, _note, other) =>
          resolve(ok ? (other ? "other" : "action") : null),
        ),
      ),
    [queue],
  );

  const dialog = shown ? (
    <ConfirmDialog
      key={shown.id}
      request={shown.request}
      onClose={(ok, note, other) => queue.close(ok, note, shown.id, other)}
    />
  ) : null;
  return { confirm, ask, choose, dialog };
}

function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest;
  onClose: (ok: boolean, note?: string, other?: boolean) => void;
}) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState(request.note?.initial ?? "");
  const ready =
    !request.typeToConfirm || typed.trim() === request.typeToConfirm;

  // Runs after the Modal has opened (a child's effects run first), so Cancel keeps the focus.
  useEffect(() => {
    cancelButton.current?.focus();
  }, []);

  return (
    <Modal
      className={c("confirm-dialog")}
      aria-labelledby="confirm-title"
      data-testid="confirm-dialog"
      onClose={() => onClose(false)}
    >
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          // A destructive action confirmed: a warning tap you can feel in the app (services/sound/haptics.ts).
          if ((request.tone ?? "danger") === "danger") feel("warning");
          onClose(true, note);
        }}
      >
        <h2
          id="confirm-title"
          data-help-private={request.privateTitle || undefined}
        >
          {request.title}
        </h2>
        <div className={c("confirm-body")}>{request.body}</div>
        {request.note && (
          <label className={c("confirm-type")}>
            <span>{request.note.label}</span>
            <textarea
              rows={3}
              maxLength={request.note.max}
              value={note}
              data-testid="confirm-note"
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        {request.typeToConfirm && (
          <label className={c("confirm-type")}>
            <span>
              <Sentence
                text={t("Type {word} to confirm")}
                word={<strong>{request.typeToConfirm}</strong>}
              />
            </span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={typed}
              data-testid="confirm-input"
              onChange={(event) => setTyped(event.target.value)}
            />
          </label>
        )}
        <div className={c("row confirm-actions")}>
          <button
            ref={cancelButton}
            type="button"
            onClick={() => onClose(false)}
            data-testid="confirm-cancel"
          >
            {t("Cancel")}
          </button>
          {request.other && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onClose(true, note, true)}
              data-testid="confirm-other"
            >
              {request.other}
            </Button>
          )}
          <Button
            type="submit"
            variant={request.tone ?? "danger"}
            disabled={!ready}
            data-testid="confirm-ok"
          >
            {request.action}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
