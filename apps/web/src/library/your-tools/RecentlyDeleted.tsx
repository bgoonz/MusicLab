import { Sentence } from "../../app/text/RichText";
import { t, tn } from "../../i18n";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { useConfirm } from "../../app/interaction/dialogs/ConfirmDialog";
import { focusIfLost } from "../../app/interaction/motion";
import { useServices } from "../../app/services";
import { classes } from "../../app/interaction/classes";
import {
  DELETED_KEEP_DAYS,
  daysLeft,
  remainingDeleted,
  type ToolRecord,
} from "../../services/tools/tools";
import { savedByTool } from "../../services/tools/memory";
import { Button, Card } from "../../ui";
import { tagFor } from "../ToolCard";
import { timeAgo } from "../export/files";
import { explainActionError } from "../../app/load-state";
import { LoadFailed } from "../../app/load";
import styles from "./RecentlyDeleted.module.css";

const c = classes(styles);

/**
 * The library's Recently deleted: tools you deleted in the last 30 days, each with the days it has
 * left, Restore, and Delete now. Loading it first purges tools whose 30 days are up (on this device
 * or account; there is no server job). Hidden while there's nothing in it; one that couldn't be read says so.
 * `version` reloads it (a tool was just deleted); `onRestored` tells the page to list the tool again.
 */
export function RecentlyDeleted({
  version = 0,
  onRestored,
}: {
  version?: number;
  onRestored?: (record: ToolRecord) => void;
}) {
  const services = useServices();
  const { tools, progress } = services;
  const { confirm, dialog } = useConfirm();
  const [deleted, setDeleted] = useState<ToolRecord[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [restored, setRestored] = useState<ToolRecord | null>(null);
  const [error, setError] = useState("");
  /** The row acted on is gone or greyed out: the keyboard goes to the row in its place, or up to the heading. */
  const stayInList = (at: number) =>
    focusIfLost(() => {
      const list = document.getElementById("recently-deleted");
      const rows = list?.querySelectorAll<HTMLElement>(
        '[data-testid="restore-tool"]',
      );
      return (
        rows?.[Math.min(at, rows.length - 1)] ??
        document.getElementById("deleted-title")
      );
    });
  const { hash } = useLocation();
  const shown = deleted.length > 0;

  // The library's "Recently deleted" link lands here; the section only appears once it has loaded.
  useEffect(() => {
    if (shown && hash === "#recently-deleted")
      document
        .getElementById("recently-deleted")
        ?.scrollIntoView({ block: "start" });
  }, [shown, hash]);

  useEffect(() => {
    let live = true;
    setListError(null);
    void remainingDeleted(tools, savedByTool(services)).then(
      (list) => {
        if (!live) return;
        setDeleted(list);
        // Deleted again since it was restored: it is in the list, so the line above no longer says it's back.
        setRestored((back) =>
          back && list.some((t) => t.id === back.id) ? null : back,
        );
      },
      (e: unknown) => {
        if (!live) return;
        setDeleted([]);
        setListError(e ?? new Error("No answer"));
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the other services are rebuilt together with progress
  }, [tools, progress, version, attempt]);

  async function restore(record: ToolRecord) {
    const at = deleted.indexOf(record);
    setBusy(record.id);
    setError("");
    try {
      await tools.restore(record.id);
      setDeleted((list) => list.filter((t) => t.id !== record.id));
      const { deletedAt: _, ...back } = record;
      setRestored(back);
      onRestored?.(back);
    } catch (e) {
      setError(
        explainActionError(
          t('Couldn\'t restore "{title}".', { title: record.title }),
          e,
        ),
      );
    } finally {
      setBusy(null);
      stayInList(at);
    }
  }

  async function deleteNow(record: ToolRecord) {
    if (
      !(await confirm({
        title: t('Delete "{title}" for good?', { title: record.title }),
        body: (
          <p>
            {tn(
              daysLeft(record.deletedAt!),
              "It and what it saved are deleted now, not in {count} day. This can't be undone.",
              "It and what it saved are deleted now, not in {count} days. This can't be undone.",
            )}
          </p>
        ),
        action: t("Delete for good"),
      }))
    )
      return;
    const at = deleted.indexOf(record);
    setBusy(record.id);
    setError("");
    try {
      await tools.remove(record.id);
      await savedByTool(services).clear(record.id);
      setDeleted((list) => list.filter((t) => t.id !== record.id));
    } catch (e) {
      setError(
        explainActionError(
          t('Couldn\'t delete "{title}".', { title: record.title }),
          e,
        ),
      );
    } finally {
      setBusy(null);
      stayInList(at);
    }
  }

  const failed = listError ? (
    <LoadFailed
      error={listError}
      onRetry={() => setAttempt((n) => n + 1)}
      what={t("Recently deleted didn't load.")}
    />
  ) : null;
  if (deleted.length === 0 && !restored) return failed;

  return (
    <Card
      as="section"
      pad="lg"
      className={c("deleted")}
      id="recently-deleted"
      aria-labelledby="deleted-title"
      data-testid="recently-deleted"
    >
      {dialog}
      <div className={c("deleted-head")}>
        <h2 id="deleted-title" tabIndex={-1}>
          {t("Recently deleted")}
        </h2>
        <p>
          {t(
            "Tools you delete wait here for {count} days, then they're gone for good. Restoring a tool doesn't publish it to the community again, even if it was published before.",
            { count: DELETED_KEEP_DAYS },
          )}
        </p>
      </div>
      {restored && (
        <p className={c("restored")} role="status" data-testid="restored-note">
          <Sentence
            text={t(
              "Restored {tool}. It's back in your tools. If it was published, publish it again from its page to share it.",
            )}
            tool={<Link to={`/t/${restored.id}`}>{restored.title}</Link>}
          />
        </p>
      )}
      {failed}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {deleted.length > 0 && (
        <ul className={c("deleted-list")}>
          {deleted.map((record) => {
            const left = daysLeft(record.deletedAt!);
            return (
              <li
                key={record.id}
                className={c("deleted-row")}
                data-testid="deleted-tool"
              >
                <span className={c("tag")} aria-hidden="true">
                  {tagFor(record.category)}
                </span>
                <span className={c("text")}>
                  <strong>{record.title}</strong>
                  <span className={c("meta")}>
                    {t("Deleted {when}", { when: timeAgo(record.deletedAt!) })}{" "}
                    ·{" "}
                    <span data-testid="days-left">
                      {left <= 1
                        ? t("Last day")
                        : tn(left, "{count} day left", "{count} days left")}
                    </span>
                  </span>
                </span>
                <span className={c("actions")}>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy === record.id}
                    data-testid="restore-tool"
                    onClick={() => void restore(record)}
                  >
                    {t("Restore")}
                  </Button>
                  <Button
                    size="sm"
                    variant="link"
                    className={c("danger")}
                    disabled={busy === record.id}
                    data-testid="delete-now"
                    onClick={() => void deleteNow(record)}
                  >
                    {t("Delete now")}
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
