import { useCallback, useEffect, useState } from "react";
import { templateManifest } from "../../library/templates/templates";
import {
  forgetToolMemory,
  type MemoryFileInfo,
  type StoredMemoryRecord,
} from "../../services/tools/memory";
import { useConfirm } from "../interaction/dialogs/ConfirmDialog";
import { explainActionError, explainError } from "../load-state";
import { useServices } from "../services";
import { classes } from "../interaction/classes";
import styles from "./SettingsPage.module.css";
import { Button } from "../../ui";
import { t, tn } from "../../i18n";

const c = classes(styles);

/** One tool's share of what tools keep (lab.memory). */
export interface ToolMemorySummary {
  tool: string;
  items: number;
  /** Bytes of the items' data. */
  dataBytes: number;
  /** Bytes of this tool's files on this device. */
  fileBytes: number;
  shelves: string[];
}

/** Group items and this device's files by tool, biggest first. */
export function summarizeToolMemory(
  records: readonly StoredMemoryRecord[],
  files: readonly MemoryFileInfo[],
): ToolMemorySummary[] {
  const byTool = new Map<string, ToolMemorySummary>();
  const entry = (tool: string) => {
    let summary = byTool.get(tool);
    if (!summary)
      byTool.set(
        tool,
        (summary = { tool, items: 0, dataBytes: 0, fileBytes: 0, shelves: [] }),
      );
    return summary;
  };
  for (const record of records) {
    const summary = entry(record.tool);
    summary.items += 1;
    summary.dataBytes += record.size;
    if (!summary.shelves.includes(record.shelf))
      summary.shelves.push(record.shelf);
  }
  for (const file of files) entry(file.tool).fileBytes += file.size;
  return [...byTool.values()].sort(
    (a, b) =>
      b.dataBytes + b.fileBytes - (a.dataBytes + a.fileBytes) ||
      a.tool.localeCompare(b.tool),
  );
}

/** "4 items · 12 KB · 3.1 MB of files on this device". */
export function describeToolMemory(summary: ToolMemorySummary): string {
  const size = (bytes: number) =>
    bytes < 1_000_000
      ? `${Math.max(1, Math.round(bytes / 1_000))} KB`
      : `${Math.round(bytes / 100_000) / 10} MB`;
  const parts = [tn(summary.items, "{count} item", "{count} items")];
  if (summary.dataBytes) parts.push(size(summary.dataBytes));
  if (summary.fileBytes)
    parts.push(
      t("{size} of files on this device", { size: size(summary.fileBytes) }),
    );
  return parts.join(" · ");
}

/** A readable name for a storage key: a template's title, your tool's title, or "A community tool". */
async function toolName(
  tool: string,
  title: (id: string) => Promise<string | null>,
) {
  if (tool.startsWith("community:")) return t("A community tool");
  return (
    templateManifest(tool)?.title ??
    (await title(tool).catch(() => null)) ??
    tool
  );
}

/**
 * Settings → Your data: what each tool keeps between visits (saved riffs, scores, logs), with a
 * Delete for each. Signed in, items follow the account; files stay on the device they were added on.
 */
export function ToolMemoryPanel() {
  const { memory, memoryFiles, tools, user } = useServices();
  const { confirm, dialog } = useConfirm();
  const [rows, setRows] = useState<
    (ToolMemorySummary & { name: string })[] | null
  >(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const summaries = summarizeToolMemory(
        await memory.list(),
        await memoryFiles.list(),
      );
      const title = async (id: string) => (await tools.get(id))?.title ?? null;
      setRows(
        await Promise.all(
          summaries.map(async (summary) => ({
            ...summary,
            name: await toolName(summary.tool, title),
          })),
        ),
      );
    } catch (failure) {
      // Not an empty list: that would say "Nothing yet."
      setError(explainError(failure));
      setRows(null);
    }
  }, [memory, memoryFiles, tools]);

  useEffect(() => {
    void load();
  }, [load]);

  async function forget(row: ToolMemorySummary & { name: string }) {
    const ok = await confirm({
      title: t("Delete what {name} keeps?", { name: row.name }),
      body: (
        <p>
          {t("{summary}. This can't be undone.", {
            summary: describeToolMemory(row),
          })}
        </p>
      ),
      action: t("Delete"),
      tone: "danger",
    });
    if (!ok) return;
    setError("");
    try {
      await forgetToolMemory(memory, memoryFiles, row.tool);
    } catch (failure) {
      setError(
        explainActionError(
          t('Couldn\'t delete "{title}".', { title: row.name }),
          failure,
        ),
      );
    }
    await load();
  }

  return (
    <div data-testid="tool-memory">
      <strong>{t("Kept by tools")}</strong>
      <p className={c("muted small")}>
        {t(
          "Things tools keep for you between visits, like saved riffs and scores you opened.",
        )}{" "}
        {user.isGuest
          ? t(
              "They're on this device; sign in to keep the names and notes with your account.",
            )
          : t(
              "Names and notes follow your account; files stay on the device you added them on.",
            )}
      </p>
      {rows === null ? null : rows.length === 0 ? (
        <p className={c("muted small")} data-testid="tool-memory-empty">
          {t("Nothing yet.")}
        </p>
      ) : (
        <ul className={c("tool-memory-list")}>
          {rows.map((row) => (
            <li key={row.tool} data-testid="tool-memory-row">
              <span>
                <strong>{row.name}</strong>{" "}
                <span className={c("muted small")}>
                  {describeToolMemory(row)}
                </span>
              </span>
              <Button
                size="sm"
                variant="danger"
                onClick={() => void forget(row)}
                aria-label={t("Delete what {name} keeps", { name: row.name })}
              >
                {t("Delete")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className={c("error small")} role="alert">
          {error}
        </p>
      )}
      {dialog}
    </div>
  );
}
