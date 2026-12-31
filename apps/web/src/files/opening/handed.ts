import type { DefaultTool } from "./open-in";

// By itself: every tool's page asks for a handed file as it starts, and shouldn't load the My files list for it.

/** Longest from the press until the tool runs; a file that waits longer is let go. */
const KEEP_MS = 60_000;

let handed: { tool: DefaultTool; file: File; at: number } | null = null;

/** The file just pressed on, for the tool whose page opens next. In memory only: never in an address or storage. */
export function handToTool(tool: DefaultTool, file: File, now = Date.now()) {
  handed = { tool, file, at: now };
}

/**
 * The file for this template, once: a reload, Reset or a second tool doesn't get it again. Asked by another
 * template, it is let go, because the musician went elsewhere.
 */
export function takeHanded(
  template: string,
  now = Date.now(),
): { tool: DefaultTool; file: File } | null {
  const was = handed;
  handed = null;
  return was && was.tool.file === template && now - was.at < KEEP_MS
    ? was
    : null;
}
