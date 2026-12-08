import type { SettingValues, ToolManifest } from "@practice-lab/protocol";

/**
 * What the app knows about the tools running on the page, for page help. A tool runs in a sandboxed
 * iframe the page can't read, so the help gets the manifest, the preset settings and what the frame
 * has seen (listening, recent errors) instead. ToolFrame keeps this up to date.
 */
export interface ToolHelpInfo {
  manifest: ToolManifest;
  presets: SettingValues | null;
  listening: string[];
  failure: string | null;
  errors: string[];
}

const tools = new Map<string, ToolHelpInfo>();
let next = 0;

/** Registers a running tool; returns its id for update and remove. */
export function addToolForHelp(info: ToolHelpInfo): string {
  const id = `tool-${++next}`;
  tools.set(id, info);
  return id;
}

export function updateToolForHelp(id: string, change: Partial<ToolHelpInfo>) {
  const info = tools.get(id);
  if (info) tools.set(id, { ...info, ...change });
}

/** Adds an error message, keeping the last five. */
export function noteToolError(id: string, message: string) {
  const info = tools.get(id);
  if (info)
    tools.set(id, {
      ...info,
      errors: [...info.errors, message.slice(0, 300)].slice(-5),
    });
}

export function removeToolForHelp(id: string) {
  tools.delete(id);
}

export function toolsForHelp(): ToolHelpInfo[] {
  return [...tools.values()];
}
