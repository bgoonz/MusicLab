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

const MANIFEST_TAG = /<script\s+type=["']application\/lab-manifest["']\s*>([\s\S]*?)<\/script>\s*/i;

export class ToolFileError extends Error {
  override name = "ToolFileError";
}

export function parseToolFile(source: string): Tool {
  const match = MANIFEST_TAG.exec(source);
  if (!match) throw new ToolFileError('Missing <script type="application/lab-manifest"> block.');

  let raw: unknown;
  try {
    raw = JSON.parse(match[1] ?? "");
  } catch (error) {
    throw new ToolFileError(`Manifest is not valid JSON: ${(error as Error).message}`);
  }

  const manifest = ToolManifestSchema.safeParse(raw);
  if (!manifest.success) {
    const issues = manifest.error.issues.map((issue) => `${issue.path.join(".") || "manifest"}: ${issue.message}`);
    throw new ToolFileError(`Invalid manifest — ${issues.join("; ")}`);
  }

  const html = (source.slice(0, match.index) + source.slice(match.index + match[0].length)).trim();
  const tool = ToolSchema.safeParse({ manifest: manifest.data, html });
  if (!tool.success) throw new ToolFileError(tool.error.issues[0]?.message ?? "Invalid tool.");
  return tool.data;
}

export function serializeToolFile(tool: Tool): string {
  const manifest = JSON.stringify(tool.manifest, null, 2).replace(/</g, "\\u003c");
  return `<script type="application/lab-manifest">\n${manifest}\n</script>\n\n${tool.html.trim()}\n`;
}
