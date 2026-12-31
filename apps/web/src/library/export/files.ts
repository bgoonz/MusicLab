import { cutName } from "../../services/files/cut-name";
import { intlLocale, msg, t, tn } from "../../i18n";
import { apiFetch, parseToolFile, type Tool } from "@practice-lab/protocol";
import { downloadBlob } from "../../services/files/download";
import { explainError } from "../../app/load-state";
import { showNotice, showUndo } from "../../app/interaction/undo-and-retry/undo";
import {
  asNewTool,
  reviewBase,
  type ToolRecord,
  type ToolRepository,
  type ToolVersionRecord,
} from "../../services/tools/tools";
import { zipStored } from "./zip";

/** A plain tool file stays small. An exported player also carries the site styles, the SDK and its player. */
const PLAIN_TOOL_BYTES = 300_000;
const EXPORTED_TOOL_BYTES = 8_000_000;

/** A failure already in the musician's words, shown as it is; any other is explained (whyFileFailed). */
export class PlainFileError extends Error {}

/** Why an import or export failed, never in the browser's or Firebase's own words. */
export const whyFileFailed = (error: unknown): string =>
  error instanceof PlainFileError ? error.message : explainError(error);

const PLAYER_ERROR = msg("The tool player didn't load. Try the export again.");

async function loadToolRuntime() {
  const runtime = await apiFetch("read", "/lab-standalone.js");
  if (!runtime.ok) throw new PlainFileError(t(PLAYER_ERROR));
  return runtime.text();
}

/**
 * Save a tool as one HTML file. Opened on its own, it has the site's page styles, the SDK's
 * styles, and a player that runs the tool. Importing that file brings back the original tool.
 */
export async function downloadTool(tool: Tool) {
  try {
    const runtime = await loadToolRuntime();
    const { exportedToolDocument } = await import("./standalone-file");
    const html = exportedToolDocument(tool, runtime);
    downloadBlob(
      `${tool.manifest.id}.html`,
      new Blob([html], { type: "text/html" }),
    );
  } catch (error) {
    showNotice(`${t("The export didn't finish.")} ${whyFileFailed(error)}`);
  }
}

/** A download name for one tool in the all-tools zip. Duplicate titles get " (2)", " (3)", and so on. */
export function exportFileName(title: string, used: Set<string>): string {
  const cleaned = cutName(
    title
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[. ]+$/g, ""),
    80,
  );
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  const base = !cleaned
    ? "Tool"
    : reserved.test(cleaned)
      ? `${cleaned} file`
      : cleaned;
  let name = `${base}.html`;
  let count = 2;
  while (used.has(name.toLocaleLowerCase())) {
    const suffix = ` (${count})`;
    name = `${cutName(base, Math.max(1, 80 - suffix.length)).trim()}${suffix}.html`;
    count += 1;
  }
  used.add(name.toLocaleLowerCase());
  return name;
}

/**
 * One zip of the same HTML files a single export would save, named from each tool's title.
 * `render` fills in the player; the caller loads that runtime once.
 */
export function buildToolsZip(
  entries: { title: string; tool: Tool }[],
  render: (tool: Tool) => string,
  modified = new Date(),
): Uint8Array {
  if (entries.length === 0)
    throw new PlainFileError(t("There are no tools to export."));
  const used = new Set<string>();
  return zipStored(
    entries.map(({ title, tool }) => ({
      name: exportFileName(title || tool.manifest.title, used),
      bytes: new TextEncoder().encode(render(tool)),
    })),
    modified,
  );
}

/** Download every current tool as practice-lab-tools.zip. */
export async function downloadAllTools(
  entries: { title: string; tool: Tool }[],
) {
  const runtime = await loadToolRuntime();
  const { exportedToolDocument } = await import("./standalone-file");
  const zip = buildToolsZip(entries, (tool) =>
    exportedToolDocument(tool, runtime),
  );
  downloadBlob(
    "practice-lab-tools.zip",
    new Blob([zip.slice()], { type: "application/zip" }),
  );
}

/** How to bring in a file whose tool you already have: replace yours, add it beside, or not at all. */
export type ImportChoice = "replace" | "copy" | null;

/** The question `importToolFile` asks, worded for `useConfirm().choose`. */
export function importQuestion(existing: ToolRecord) {
  return {
    title: t("You already have {title}", { title: existing.title }),
    body: t(
      "This file is a version of one of your tools. Keep both adds it as a new tool; Replace puts it in place of yours.",
    ),
    action: t("Keep both"),
    tone: "primary" as const,
    other: t("Replace"),
  };
}

/** `choose` for importToolFile, from useConfirm's `choose`. */
export function askImport(
  choose: (
    question: ReturnType<typeof importQuestion>,
  ) => Promise<"action" | "other" | null>,
) {
  return async (existing: ToolRecord): Promise<ImportChoice> => {
    const answer = await choose(importQuestion(existing));
    return answer === "action" ? "copy" : answer === "other" ? "replace" : null;
  };
}

/** Whether a file holds exactly the tool you have (whatever the key order or version number). */
function sameTool(a: Tool, b: Tool): boolean {
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.keys(value as object)
              .sort()
              .map((key) => [
                key,
                stable((value as Record<string, unknown>)[key]),
              ]),
          )
        : value;
  // The version number follows the saves, not the content.
  const content = (tool: Tool) =>
    JSON.stringify(
      stable({ ...tool, manifest: { ...tool.manifest, version: 0 } }),
    );
  return content(a) === content(b);
}

/**
 * Add a tool file to the library (D-1, pass 3). A file of a tool you don't have is saved as it is.
 * A file of one of your tools never replaces it unasked: the same tool just opens it; a different
 * one asks `choose` (Replace, with an Undo that puts yours back, or Keep both). With no `choose`,
 * or a tool in Recently deleted or a template, it comes in as a new tool. Null when cancelled.
 */
export async function importToolFile(
  file: File,
  tools: ToolRepository,
  templateIds: ReadonlySet<string>,
  choose?: (existing: ToolRecord) => Promise<ImportChoice>,
): Promise<ToolRecord | null> {
  if (file.size > EXPORTED_TOOL_BYTES)
    throw new PlainFileError(t("That file is too large to be a tool file."));
  const text = await file.text();
  if (file.size > PLAIN_TOOL_BYTES && !text.includes("application/lab-tool")) {
    throw new PlainFileError(t("That file is too large to be a tool file."));
  }
  const parsed = parseToolFile(text);
  const found = templateIds.has(parsed.manifest.id)
    ? null
    : await tools.get(parsed.manifest.id, { includeDeleted: true });
  // A tool in Recently deleted stays there untouched: the file comes in as a new tool.
  const existing = found && found.deletedAt === undefined ? found : null;
  const before = existing ? await tools.current(existing.id) : null;
  if (existing && before && sameTool(before.tool, parsed)) return existing;
  const choice: ImportChoice = existing
    ? choose
      ? await choose(existing)
      : "copy"
    : null;
  if (existing && choice === null) return null;
  const replacing = existing !== null && choice === "replace";
  // Never import under a template's id, so a copy can't be confused with the original.
  const tool =
    templateIds.has(parsed.manifest.id) || (found && !replacing)
      ? asNewTool(parsed)
      : parsed;
  const earlier = replacing ? await tools.versions(existing.id) : [];
  const { record, version } = await tools.addVersion({
    tool,
    label: replacing
      ? t("Imported {name}", { name: file.name })
      : t("Imported from {name}", { name: file.name }),
    kind: "imported",
  });
  if (!replacing) return record;
  const kept = (
    await tools.keepOnly(
      record.id,
      version.id,
      earlier.map((v) => v.id),
    )
  ).record;
  if (before) {
    // What an Undo that failed half way already wrote: pressed again, it goes on from there.
    type Written = Awaited<ReturnType<ToolRepository["addVersion"]>>;
    let under: Written | undefined;
    let back: Written | undefined;
    showUndo({
      message: t("Replaced {title} with the file.", { title: existing.title }),
      onUndo: async () => {
        // Something saved to the tool since (an AI change finishing late) stays: yours comes back beside it.
        const now = await tools.current(kept.id);
        const ours = [version, under?.version, back?.version];
        if (!ours.some((written) => written && written.id === now?.id)) {
          await tools.addVersion({
            tool: asNewTool(before.tool),
            label: before.label,
            kind: before.kind,
            ...(existing.fromCommunity ? { fromCommunity: true as const } : {}),
          });
          return;
        }
        // An AI change that was waiting for Keep or Undo waits again, beside what it would replace.
        const base = reviewBase(earlier, before);
        const again = (old: ToolVersionRecord, replaces?: string) =>
          tools.addVersion({
            tool: old.tool,
            label: old.label,
            kind: old.kind,
            ...(replaces ? { replaces } : {}),
          });
        if (base) under ??= await again(base);
        back ??= await again(before, under?.version.id);
        await tools.keepOnly(back.record.id, back.version.id, [version.id]);
      },
    });
  }
  return kept;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", or a date. */
export function timeAgo(timestamp: number) {
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 60) return t("just now");
  if (seconds < 3600)
    return t("{count} min ago", { count: Math.floor(seconds / 60) });
  if (seconds < 86_400)
    return t("{count} h ago", { count: Math.floor(seconds / 3600) });
  if (seconds < 7 * 86_400)
    return tn(
      Math.floor(seconds / 86_400),
      "{count} day ago",
      "{count} days ago",
    );
  return new Date(timestamp).toLocaleDateString(intlLocale());
}
