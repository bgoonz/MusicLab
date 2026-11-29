import { parseToolFile, serializeToolFile, type Tool } from "@practice-lab/protocol";
import { asNewTool, type ToolRecord, type ToolRepository } from "../services/tools";

/** Save a tool as a single .html tool file the user can keep, share or import later. */
export function downloadTool(tool: Tool) {
  const url = URL.createObjectURL(new Blob([serializeToolFile(tool)], { type: "text/html" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${tool.manifest.id}.html`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/**
 * Add a tool file to the library. A file whose id is already one of your tools becomes a new
 * version of it; anything else is saved as a new tool.
 */
export async function importToolFile(file: File, tools: ToolRepository, templateIds: Set<string>): Promise<ToolRecord> {
  if (file.size > 300_000) throw new Error("That file is too large to be a tool file.");
  const parsed = parseToolFile(await file.text());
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
