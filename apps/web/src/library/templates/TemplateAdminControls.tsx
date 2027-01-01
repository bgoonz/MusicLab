import { useState } from "react";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { useServices } from "../../app/services";
import { Badge, Button } from "../../ui";
import {
  setTemplateState,
  templateState,
  type StoredTemplateState,
} from "./template-status";
import { useTemplateStatus } from "./useTemplateStatus";

const ACTIONS: Record<StoredTemplateState, string> = {
  listed: "Restored a template",
  hidden: "Hid a template",
  deleted: "Deleted a template",
};

/**
 * Changes one template's state as an admin, with a confirmation for Delete, and logs it in the admin
 * audit log. Shared by the template cards, the template's own page and the admin panel's list.
 */
export function useTemplateAdmin() {
  const { loadDb, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function change(
    file: string,
    title: string,
    state: StoredTemplateState,
  ) {
    if (!loadDb) return;
    if (
      state === "deleted" &&
      !(await confirm({
        title: `Delete "${title}"?`,
        body: (
          <p>
            It disappears for everyone, admins too, and its pages send people to
            Templates. Routines and copies made from it keep working. You can
            restore it from Admin, Messages, Templates.
          </p>
        ),
        action: "Delete template",
      }))
    )
      return;
    setBusy(true);
    try {
      const db = await loadDb();
      await setTemplateState(db, file, state);
      setMessage(
        state === "listed"
          ? `"${title}" is back for everyone.`
          : state === "hidden"
            ? `"${title}" is hidden from everyone but admins.`
            : `"${title}" is deleted.`,
      );
      // Loaded on demand: the Firestore SDK stays out of the Templates page's first download.
      void import("../../admin/audit-log").then(({ logAdminAction }) =>
        logAdminAction(db, user.email, {
          action: ACTIONS[state],
          target: title,
          detail: file,
        }),
      );
    } catch (e) {
      setMessage(`Couldn't change "${title}": ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return { change, busy, message, dialog };
}

/**
 * Hide/Unhide and Delete for one template, shown to admins only (the caller checks). `compact` for a
 * card's footer.
 */
export function TemplateAdminControls({
  file,
  title,
  compact,
}: {
  file: string;
  title: string;
  compact?: boolean;
}) {
  const status = useTemplateStatus(true);
  const state = templateState(status, file);
  const { change, busy, message, dialog } = useTemplateAdmin();
  // Off the list in the code (UNLISTED_TEMPLATES): nothing to hide.
  if (state === "unlisted") return null;
  return (
    <div
      className="template-admin"
      data-testid={`template-admin-${file}`}
      role="group"
      aria-label={`Admin: ${title}`}
    >
      {state === "hidden" && (
        <Badge tone="warn" data-testid="template-hidden-badge">
          Hidden
        </Badge>
      )}
      {state === "hidden" ? (
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void change(file, title, "listed")}
        >
          Unhide
        </Button>
      ) : (
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void change(file, title, "hidden")}
        >
          Hide
        </Button>
      )}
      <Button
        size="sm"
        variant="danger"
        disabled={busy}
        onClick={() => void change(file, title, "deleted")}
      >
        Delete
      </Button>
      {!compact && message && (
        <span className="muted small" role="status">
          {message}
        </span>
      )}
      {dialog}
    </div>
  );
}
