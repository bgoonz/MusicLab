import { MEDIA_ACCEPT, type MediaOffer } from "@practice-lab/protocol";
import { extensionOf } from "../layout";

/**
 * "Open in Song Studio" and the like in My files (Bryan, 29 December 2026): each kind of file has one of our own
 * tools that opens it. Only those: a community, AI-built or changed tool never gets a file it didn't ask for.
 */

export type OpensBy =
  /** The app's own player opens it, with the offer the tool makes itself; the tool never gets the file. */
  | { by: "player"; offer: Partial<MediaOffer> }
  /** The page's passage picker reads it. */
  | { by: "passage" }
  /** The tool's own file input gets it, by the input's id; `button` is what opens it by hand. */
  | { by: "input"; input: string; button: string };

export type DefaultTool = {
  /** The template's file name. */
  file: string;
  title: string;
  extensions: readonly string[];
} & OpensBy;

const mediaExtensions = MEDIA_ACCEPT.any
  .split(",")
  .filter((part) => part.startsWith("."))
  .map((part) => part.slice(1));

export const DEFAULT_TOOLS: readonly DefaultTool[] = [
  {
    file: "song-studio",
    title: "Song Studio",
    extensions: mediaExtensions,
    by: "player",
    offer: { kind: "any", stems: true, compact: true, loop: false },
  },
  {
    file: "tab-riff-trainer",
    title: "Tab Riff Trainer",
    // Not .txt: most of those aren't tabs, and the browser shows them well.
    extensions: ["gp", "gp3", "gp4", "gp5", "gpx", "gtp", "tab"],
    by: "passage",
  },
  {
    file: "score-player",
    title: "Score Player",
    extensions: ["musicxml", "mxl", "xml"],
    by: "input",
    input: "file",
    button: "Open a score",
  },
  {
    file: "sight-reading-listen",
    title: "Play It as Written",
    extensions: ["mid", "midi", "abc"],
    by: "input",
    input: "file",
    button: "Open a score file",
  },
];

/** The tool a file opens in, or null for one that none of ours reads. */
export function defaultToolFor(name: string): DefaultTool | null {
  const ext = extensionOf(name);
  return DEFAULT_TOOLS.find((tool) => tool.extensions.includes(ext)) ?? null;
}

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
