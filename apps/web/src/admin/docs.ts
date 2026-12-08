import { Marked, type Tokens } from "marked";

/** What GET /free/admin/docs lists (apps/worker/src/docs-library.ts). */
export interface DocEntry {
  path: string;
  title: string;
  kind: "markdown" | "image" | "pdf";
  bytes: number;
}

/** Where Admin → Docs gets the docs: the Worker (staff only), or fixtures on /dev/admin. */
export interface DocsSource {
  list(): Promise<DocEntry[]>;
  text(path: string): Promise<string>;
  file(path: string): Promise<Blob>;
}

/** Thrown by a source when the person isn't on the Worker's staff list, or the Worker has no docs. */
export class DocsUnavailable extends Error {
  constructor(readonly reason: "staff" | "none") {
    super(reason === "staff" ? "Staff only." : "Docs aren't available.");
  }
}

export const HOME_DOC = "docs/README.md";

/** GitHub-style heading ids, so "#open-tasks" links land on "## Open tasks". */
export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");
}

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Markdown to HTML for the docs. Raw HTML in a doc is shown as text, never run, so a doc can't put
 * markup or script into the admin page. Headings get ids for "#section" links.
 */
const marked = new Marked({
  gfm: true,
  useNewRenderer: true,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    heading(
      this: {
        parser: { parseInline(tokens: Tokens.Heading["tokens"]): string };
      },
      { tokens, depth, text }: Tokens.Heading,
    ) {
      return `<h${depth} id="${escapeHtml(slug(text))}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
    },
  },
});

export function renderMarkdown(text: string): string {
  return marked.parse(text, { async: false }) as string;
}

export interface DocSection {
  id: string;
  text: string;
}

/** A doc's "## " sections, for its "On this page" list (ids match the rendered headings). */
export function outline(text: string): DocSection[] {
  return marked.lexer(text)
    .filter((token): token is Tokens.Heading => token.type === "heading" && token.depth === 2)
    .map((token) => ({ id: slug(token.text), text: token.text.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*_]/g, "") }));
}

/** Minutes to read, at about 230 words a minute (code and tables count as words too). */
export function readingMinutes(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 230));
}

/** Joins a relative path onto a folder, resolving "." and "..". */
function join(folder: string, relative: string): string {
  const parts = folder ? folder.split("/") : [];
  for (const part of relative.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

export const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

export type DocLink =
  | { kind: "doc"; path: string; hash: string }
  | { kind: "anchor"; hash: string }
  | { kind: "external"; href: string }
  /** A file elsewhere in the repository (code, config): not served here. */
  | { kind: "outside"; path: string };

/** What a link in the doc at `from` points to. `known` says which paths the docs list has. */
export function resolveLink(
  from: string,
  href: string,
  known: (path: string) => boolean,
): DocLink {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: "external", href };
  if (href.startsWith("#"))
    return { kind: "anchor", hash: decodeURIComponent(href.slice(1)) };
  const [rawPath, hash = ""] = href.split("#") as [string, string?];
  const clean = decodeURIComponent(rawPath.split("?")[0]!);
  const path = clean.startsWith("/")
    ? clean.slice(1)
    : join(folderOf(from), clean);
  // A folder link ("features/") opens its README when there is one.
  const target = known(path)
    ? path
    : known(join(path, "README.md"))
      ? join(path, "README.md")
      : null;
  return target
    ? { kind: "doc", path: target, hash: decodeURIComponent(hash) }
    : { kind: "outside", path };
}

export interface DocFolder {
  folder: string;
  docs: DocEntry[];
}

/** The docs by folder, "docs" first and the rest in path order. */
export function byFolder(docs: readonly DocEntry[]): DocFolder[] {
  const folders = new Map<string, DocEntry[]>();
  for (const doc of docs) {
    const folder = folderOf(doc.path);
    folders.set(folder, [...(folders.get(folder) ?? []), doc]);
  }
  return [...folders]
    .sort(([a], [b]) =>
      a === "docs" ? -1 : b === "docs" ? 1 : a.localeCompare(b),
    )
    .map(([folder, list]) => ({
      folder,
      // README first, then by title.
      docs: [...list].sort(
        (a, b) =>
          Number(b.path.endsWith("/README.md")) -
            Number(a.path.endsWith("/README.md")) ||
          a.title.localeCompare(b.title),
      ),
    }));
}

/** Docs whose title or path has every word of the query. */
export function filterDocs(
  docs: readonly DocEntry[],
  query: string,
): DocEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...docs];
  return docs.filter((doc) => {
    const hay = `${doc.title} ${doc.path}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
