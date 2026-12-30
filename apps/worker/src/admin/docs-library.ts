// The whole docs/ folder, bundled into the Worker by Vite at build time (like admin-docs.ts), for
// Admin → Docs. Staff only (GET /free/admin/docs): the docs are internal, so they are never part of
// the public site's files. Refreshed on every Worker deploy. Markdown as text (through scrubSecrets);
// pictures and PDFs as data: URLs, served back as files. Also the repository's top-level Markdown
// (README, REFERENCE.md…), and the names (never contents) of the files git tracks, so the viewer links
// a doc's mention of a code file to GitHub only when that file exists. The App Store screenshots are
// listed by name only: bundled, they were half of the deployed script.

import tracked, { builtFrom } from "virtual:practice-lab-repo-files";
import { scrubSecrets } from "./admin-context";

const texts = import.meta.glob<string>("../../../../docs/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});
// The repository's other Markdown that docs point to (README, CLAUDE.md, the SDK's REFERENCE.md, which
// the Worker already bundles for the AI builder, templates/README.md…). Only files git tracks are kept.
const repoTexts = import.meta.glob<string>(
  [
    "../../../../*.md",
    "../../../../apps/*/*.md",
    "../../../../packages/*/*.md",
    "../../../../templates/*.md",
    "../../../../infra/*/*.md",
  ],
  { query: "?raw", import: "default", eager: true },
);
// Keep NOT_BUNDLED and the glob's "!" pattern in step (import.meta.glob takes only literals).
const NOT_BUNDLED = "docs/app-store/screenshots/";
const binaries = import.meta.glob<string>(
  [
    "../../../../docs/**/*.{png,jpg,jpeg,gif,webp,svg,pdf}",
    "!../../../../docs/app-store/screenshots/**",
  ],
  { query: "?inline", import: "default", eager: true },
);

export type DocKind = "markdown" | "image" | "pdf";

export interface DocEntry {
  /** Repository path, like "docs/rules.md". */
  path: string;
  /** The first "# " heading of a Markdown file, else the file name. */
  title: string;
  kind: DocKind;
  bytes: number;
  /** A Markdown file's links to other files ("setup.md", "../rules.md#deploying"), as written: the app
   * resolves them, for each doc's "Links here" list. Web addresses and "#section" links are left out. */
  links?: string[];
  /** False for a picture or PDF that is only named: the Worker doesn't hold its bytes. */
  bundled?: false;
}

export interface DocsLibrary {
  list(): DocEntry[];
  /** Every file git tracks in the repository (paths only), minus env and key files. */
  repoFiles(): readonly string[];
  /** The date of the commit these docs come from (ISO), or "" when it isn't known. */
  asOf: string;
  /** A Markdown file's text, or null. */
  text(path: string): string | null;
  /** A picture or PDF: its bytes and type, or null. */
  file(path: string): { type: string; body: Uint8Array<ArrayBuffer> } | null;
}

/** This file's folder: Vite names a globbed file from here, so apps/mobile's README is "../../../mobile/README.md". */
const HERE = "apps/worker/src/admin";
function repoPath(path: string): string {
  if (!path.startsWith("../")) return path;
  const parts = HERE.split("/");
  for (const part of path.split("/"))
    if (part === "..") parts.pop();
    else parts.push(part);
  return parts.join("/");
}
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function titleOf(path: string, text: string): string {
  const heading = /^#\s+(.+?)\s*#*\s*$/m.exec(text);
  return heading ? heading[1]!.trim() : fileName(path);
}

function decodeDataUrl(
  url: string,
): { type: string; body: Uint8Array<ArrayBuffer> } | null {
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(url);
  if (!match) return null;
  const [, type, base64, data] = match;
  if (base64) {
    const raw = atob(data!);
    const body = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) body[i] = raw.charCodeAt(i);
    return { type: type!, body };
  }
  return {
    type: type!,
    body: new TextEncoder().encode(decodeURIComponent(data!)),
  };
}

/** How many bytes a data: URL holds, without decoding it. */
function decodedBytes(url: string): number {
  const comma = url.indexOf(",");
  const data = url.slice(comma + 1);
  if (!url.slice(0, comma).endsWith(";base64"))
    return decodeURIComponent(data).length;
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return (data.length * 3) / 4 - padding;
}

/** The relative link targets in a Markdown text, outside code: inline links, pictures and reference definitions. */
export function linkTargets(text: string): string[] {
  const prose = text
    .replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "")
    .replace(/`[^`\n]*`/g, "");
  const found = new Set<string>();
  for (const match of prose.matchAll(
    /\]\(\s*<?([^)\s>]+)|^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s|$)/gm,
  )) {
    const href = (match[1] ?? match[2])!;
    if (!href.startsWith("#") && !/^[a-z][a-z0-9+.-]*:/i.test(href))
      found.add(href);
  }
  return [...found];
}

/** A library from repository-path → content maps (the real one below; tests pass their own). */
export function createDocsLibrary(
  markdown: Record<string, string>,
  files: Record<string, string>,
  repo: readonly string[] = [],
  /** Pictures and PDFs to list by name, without their bytes. */
  unbundled: readonly string[] = [],
  asOf = "",
): DocsLibrary {
  const md = new Map(
    Object.entries(markdown).map(([p, t]) => [repoPath(p), t]),
  );
  const bin = new Map(Object.entries(files).map(([p, u]) => [repoPath(p), u]));
  // Worked out on first use, not at every Worker start (most requests never open Docs).
  let entries: DocEntry[] | null = null;
  const list = () =>
    (entries ??= [
      ...[...md].map(([path, text]): DocEntry => ({
        path,
        title: titleOf(path, text),
        kind: "markdown",
        bytes: new TextEncoder().encode(text).length,
        links: linkTargets(text),
      })),
      ...[...bin].map(([path, url]): DocEntry => ({
        path,
        title: fileName(path),
        kind: path.endsWith(".pdf") ? "pdf" : "image",
        bytes: decodedBytes(url),
      })),
      ...unbundled.map((path): DocEntry => ({
        path,
        title: fileName(path),
        kind: path.endsWith(".pdf") ? "pdf" : "image",
        bytes: 0,
        bundled: false,
      })),
    ].sort((a, b) => a.path.localeCompare(b.path)));
  return {
    list,
    repoFiles: () => repo,
    asOf,
    // Scrubbed when served (not at Worker start: most requests never open Docs).
    text: (path) => {
      const text = md.get(path);
      return text === undefined ? null : scrubSecrets(text);
    },
    file: (path) => {
      const url = bin.get(path);
      return url ? decodeDataUrl(url) : null;
    },
  };
}

/** Repository Markdown outside docs/ that git tracks (never an ignored or untracked file). */
export function trackedOnly(
  markdown: Record<string, string>,
  repo: readonly string[],
): Record<string, string> {
  const keep = new Set(repo);
  return Object.fromEntries(
    Object.entries(markdown).filter(([path]) => keep.has(repoPath(path))),
  );
}

export const docsLibrary = createDocsLibrary(
  { ...texts, ...trackedOnly(repoTexts, tracked) },
  binaries,
  tracked,
  tracked.filter(
    (path) =>
      path.startsWith(NOT_BUNDLED) &&
      /\.(png|jpe?g|gif|webp|svg|pdf)$/.test(path),
  ),
  builtFrom,
);
