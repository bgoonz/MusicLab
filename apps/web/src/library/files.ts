import { intlLocale, msg, t, tn } from "../i18n";
import { parseToolFile, type Tool } from "@practice-lab/protocol";
import { downloadBlob } from "../services/download";
import { showNotice } from "../app/undo";
import {
  asNewTool,
  type ToolRecord,
  type ToolRepository,
} from "../services/tools";
import { zipStored } from "./zip";

/** A plain tool file stays small. An exported player also carries the site styles, the SDK and its player. */
const PLAIN_TOOL_BYTES = 300_000;
const EXPORTED_TOOL_BYTES = 8_000_000;

const PLAYER_ERROR = msg("The tool player didn't load. Try the export again.");

async function loadToolRuntime() {
  const runtime = await fetch("/lab-standalone.js");
  if (!runtime.ok) throw new Error(t(PLAYER_ERROR));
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
    showNotice(
      error instanceof Error ? error.message : t("The export didn't finish."),
    );
  }
}

/** A download name for one tool in the all-tools zip. Duplicate titles get " (2)", " (3)", and so on. */
export function exportFileName(title: string, used: Set<string>): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "")
    .slice(0, 80);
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
    name = `${base.slice(0, Math.max(1, 80 - suffix.length)).trim()}${suffix}.html`;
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
  if (entries.length === 0) throw new Error(t("There are no tools to export."));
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

/**
 * Add a tool file to the library. A file whose id is already one of your tools replaces it (a tool
 * keeps one version); anything else is saved as a new tool.
 */
export async function importToolFile(
  file: File,
  tools: ToolRepository,
  templateIds: ReadonlySet<string>,
): Promise<ToolRecord> {
  if (file.size > EXPORTED_TOOL_BYTES)
    throw new Error(t("That file is too large to be a tool file."));
  const text = await file.text();
  if (file.size > PLAIN_TOOL_BYTES && !text.includes("application/lab-tool")) {
    throw new Error(t("That file is too large to be a tool file."));
  }
  const parsed = parseToolFile(text);
  const found = await tools.get(parsed.manifest.id, { includeDeleted: true });
  // A tool in Recently deleted stays there untouched: the file comes in as a new tool.
  const existing = found && found.deletedAt === undefined ? found : null;
  // Never import under a template's id, so a copy can't be confused with the original.
  const tool =
    templateIds.has(parsed.manifest.id) || (found && !existing)
      ? asNewTool(parsed)
      : parsed;
  const { record, version } = await tools.addVersion({
    tool,
    label: existing
      ? t("Imported {name}", { name: file.name })
      : t("Imported from {name}", { name: file.name }),
    kind: "imported",
  });
  return existing
    ? (await tools.keepOnly(record.id, version.id)).record
    : record;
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
