import { describeIssues } from "./issues";
import { ToolManifestSchema, ToolSchema, type Tool } from "./manifest";

/**
 * A tool file is a single HTML file: a manifest in a JSON script tag, followed by the tool's markup.
 *
 *   <script type="application/lab-manifest">{ "id": "...", ... }</script>
 *   <style>...</style>
 *   <div>...</div>
 *   <script>lab.clock.onBeat(...)</script>
 *
 * It is the format for examples, templates, export/import and AI output.
 */

const MANIFEST_TAG =
  /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>\s*/i;

/** The export wrapper keeps the original tool file here, so import can ignore the player around it. */
export const LAB_TOOL_TYPE = "application/lab-tool";
const TOOL_TAG =
  /<script\s+type=["']application\/lab-tool["']\s*>([\s\S]*?)<\/script>/i;

/**
 * Hide a closing script tag so the tool source can sit inside the export wrapper. A tag the tool's own code
 * already writes with backslashes gets one more, so extractEmbeddedTool gives back exactly what went in.
 */
export function embedToolSource(source: string): string {
  return source.replace(/<(\\*\/script)/gi, "<\\$1");
}

/** Undo {@link embedToolSource}: also what the player in a downloaded tool runs (packages/sdk standalone.ts). */
export function unembedToolSource(source: string): string {
  return source.replace(/<\\(\\*\/script)/gi, "<$1");
}

/** The tool file inside a downloaded tool's page, or null when `source` isn't one. */
export function extractEmbeddedTool(source: string): string | null {
  const wrapped = TOOL_TAG.exec(source);
  if (!wrapped) return null;
  return unembedToolSource(wrapped[1] ?? "");
}

export class ToolFileError extends Error {
  override name = "ToolFileError";
}

export function parseToolFile(source: string): Tool {
  const embedded = extractEmbeddedTool(source);
  if (embedded !== null) return parseToolFile(embedded);
  const match = MANIFEST_TAG.exec(source);
  if (!match)
    throw new ToolFileError(
      'Missing <script type="application/lab-manifest"> block.',
    );

  let raw: unknown;
  try {
    raw = JSON.parse(match[1] ?? "");
  } catch (error) {
    throw new ToolFileError(
      `Manifest is not valid JSON: ${(error as Error).message}`,
    );
  }

  const manifest = ToolManifestSchema.safeParse(raw);
  if (!manifest.success) {
    throw new ToolFileError(
      `Invalid manifest — ${describeIssues(manifest.error, "manifest")}`,
    );
  }

  const html = (
    source.slice(0, match.index) + source.slice(match.index + match[0].length)
  ).trim();
  const tool = ToolSchema.safeParse({ manifest: manifest.data, html });
  if (!tool.success)
    throw new ToolFileError(tool.error.issues[0]?.message ?? "Invalid tool.");
  return tool.data;
}

export function serializeToolFile(tool: Tool): string {
  const manifest = JSON.stringify(tool.manifest, null, 2).replace(
    /</g,
    "\\u003c",
  );
  return `<script type="application/lab-manifest">\n${manifest}\n</script>\n\n${tool.html.trim()}\n`;
}

/**
 * HTML in small letters for finding its tags, each letter where it was. `toLowerCase` makes some longer (the Turkish
 * İ becomes two), so every place found after one is wrong in the original.
 */
export function lowerTags(html: string): string {
  return html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());
}
