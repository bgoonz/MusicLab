import { parseToolFile, type Tool } from "@practice-lab/protocol";
import { asNewTool, type ToolRecord, type ToolRepository } from "../services/tools";

/** A plain tool file stays small. An exported player also carries the site styles, the SDK and its player. */
const PLAIN_TOOL_BYTES = 300_000;
const EXPORTED_TOOL_BYTES = 8_000_000;

/**
 * Save a tool as one HTML file. Opened on its own, it has the site's page styles, the SDK's
 * styles, and a player that runs the tool. Importing that file brings back the original tool.
 */
export async function downloadTool(tool: Tool) {
  try {
    const runtime = await fetch("/lab-standalone.js");
    if (!runtime.ok) throw new Error("The tool player didn't load. Try the export again.");
    const { exportedToolDocument } = await import("./standalone-file");
    const html = exportedToolDocument(tool, await runtime.text());
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${tool.manifest.id}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  } catch (error) {
    window.alert(error instanceof Error ? error.message : "The export didn't finish.");
  }
}

/**
 * Add a tool file to the library. A file whose id is already one of your tools becomes a new
 * version of it; anything else is saved as a new tool.
 */
export async function importToolFile(file: File, tools: ToolRepository, templateIds: Set<string>): Promise<ToolRecord> {
  if (file.size > EXPORTED_TOOL_BYTES) throw new Error("That file is too large to be a tool file.");
  const text = await file.text();
  if (file.size > PLAIN_TOOL_BYTES && !text.includes("application/lab-tool")) {
    throw new Error("That file is too large to be a tool file.");
  }
  const parsed = parseToolFile(text);
  const existing = await tools.get(parsed.manifest.id);
  // Never import under a template's id, so a copy can't be confused with the original.
  const tool = templateIds.has(parsed.manifest.id) ? asNewTool(parsed) : parsed;
  const { record } = await tools.addVersion({ tool, label: existing ? `Imported ${file.name}` : `Imported from ${file.name}`, kind: "imported" });
  return record;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", or a date. */
export function timeAgo(timestamp: number) {
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)} day${seconds < 2 * 86_400 ? "" : "s"} ago`;
  return new Date(timestamp).toLocaleDateString();
}
