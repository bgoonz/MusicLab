import { lowerTags } from "@practice-lab/protocol";
import { Marked, type Tokens } from "marked";

/** What GET /free/admin/docs lists (apps/worker/src/admin/docs-library.ts). */
export interface DocEntry {
  path: string;
  title: string;
  kind: "markdown" | "image" | "pdf";
  bytes: number;
  /** A Markdown file's links to other files, as written (from a Worker deployed since 8 December). */
  links?: string[];
  /** False for a picture or PDF the Worker only names (the App Store screenshots). */
  bundled?: false;
}

/** Where Admin → Docs gets the docs: the Worker (staff only), or fixtures on /dev/admin. */
export interface DocsSource {
  list(): Promise<DocEntry[]>;
  text(path: string): Promise<string>;
  file(path: string): Promise<Blob>;
  /** The names of the files git tracks in the repository (a Worker deployed since 9 December). */
  repoFiles?(): Promise<string[]>;
  /** The date of the commit the docs come from (a Worker deployed since 29 December), or "". */
  asOf?(): Promise<string>;
}

/**
 * "Docs as of 21 Dec 2026, 21:53" in the reader's own time and language; null without a date. Docs reach
 * the Worker only when it is deployed, so this says how far behind the repository they may be.
 */
export function asOfLabel(iso: string): string | null {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return null;
  return `Docs as of ${date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
}

/** Thrown by a source when the person isn't on the Worker's staff list, or the Worker has no docs. */
export class DocsUnavailable extends Error {
  constructor(readonly reason: "staff" | "none") {
    super(reason === "staff" ? "Staff only." : "Docs aren't available.");
  }
}

export const HOME_DOC = "docs/README.md";

/** Drop `<...>` pairs. A `<` with no `>` stays, so prose like "a < b" is unchanged. */
function withoutTags(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt < 0) return out + text.slice(i);
    const gt = text.indexOf(">", lt + 1);
    if (gt < 0) return out + text.slice(lt);
    out += text.slice(i, lt);
    i = gt + 1;
  }
  return out;
}

/** GitHub-style heading ids, so "#open-tasks" links land on "## Open tasks". */
export function slug(text: string): string {
  return withoutTags(text)
    .toLowerCase()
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

/** Text between tags: "<" and ">" escaped, and "&" too unless it starts an entity. */
const escapeText = (text: string) =>
  text
    .replace(/&(?!#?[a-z0-9]+;)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Tags a doc may use, each with the attributes it may keep. Everything else is dropped. */
const ALLOWED: Record<string, readonly string[]> = {
  ...Object.fromEntries(
    (
      "b i em strong u s del ins mark small sub sup kbd code samp var q cite br hr wbr span blockquote pre summary " +
      "ul li dl dt dd table thead tbody tfoot tr caption figure figcaption h1 h2 h3 h4 h5 h6"
    )
      .split(" ")
      .map((tag) => [tag, []]),
  ),
  a: ["id", "name", "href", "title"],
  img: ["src", "alt", "title", "width", "height"],
  abbr: ["title"],
  details: ["open"],
  ol: ["start"],
  p: ["align"],
  div: ["align"],
  th: ["colspan", "rowspan", "align"],
  td: ["colspan", "rowspan", "align"],
};
const VOID_TAGS = new Set(["br", "hr", "wbr", "img"]);
/** Elements dropped with everything inside them (a lone opening tag is dropped on its own, below). */
const DROP_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "applet",
  "noscript",
  "noembed",
  "noframes",
  "template",
  "textarea",
  "select",
  "svg",
  "math",
  "title",
  "head",
  "xmp",
  "video",
  "audio",
  "canvas",
]);

/**
 * Remove those elements, tags and contents, including closes like `</script >` and `</SCRIPT>`.
 * An opening tag with no close is left for the tag walk, which drops the tag and keeps the text.
 */
function dropDangerous(raw: string): string {
  const lower = lowerTags(raw);
  let out = "";
  let i = 0;
  while (i < raw.length) {
    const lt = lower.indexOf("<", i);
    if (lt < 0) return out + raw.slice(i);
    const nameStart = lt + 1;
    if (!/[a-z]/i.test(raw[nameStart] ?? "")) {
      out += raw.slice(i, nameStart);
      i = nameStart;
      continue;
    }
    let nameEnd = nameStart;
    while (nameEnd < raw.length && /[a-z0-9]/i.test(raw[nameEnd]!)) nameEnd++;
    const name = lower.slice(nameStart, nameEnd);
    if (!DROP_TAGS.has(name)) {
      out += raw.slice(i, nameEnd);
      i = nameEnd;
      continue;
    }
    const openEnd = raw.indexOf(">", nameEnd);
    if (openEnd < 0) return out + raw.slice(i);
    const closeNeedle = `</${name}`;
    let closeFrom = openEnd + 1;
    let closeEnd = -1;
    while (closeFrom < raw.length) {
      const close = lower.indexOf(closeNeedle, closeFrom);
      if (close < 0) break;
      const after = lower[close + closeNeedle.length];
      if (after && /[a-z0-9]/i.test(after)) {
        closeFrom = close + closeNeedle.length;
        continue;
      }
      const gt = raw.indexOf(">", close + closeNeedle.length);
      if (gt < 0) break;
      closeEnd = gt + 1;
      break;
    }
    if (closeEnd < 0) {
      out += raw.slice(i, nameEnd);
      i = nameEnd;
      continue;
    }
    out += raw.slice(i, lt);
    i = closeEnd;
  }
  return out;
}
/** Real HTML elements that aren't allowed: the tag goes, its text stays. Any other "<word>" is prose. */
const OTHER_HTML = new Set(
  (
    "html body link meta base form input button option optgroup label fieldset legend output progress meter " +
    "dialog menu nav header footer main section article aside font center marquee blink area map col colgroup " +
    "data time ruby rt rp bdi bdo dfn address big tt strike acronym source track param picture slot portal " +
    "script style iframe frame frameset object embed applet noscript template textarea select svg math title head noembed noframes xmp plaintext video audio canvas"
  ).split(" "),
);
const TAG =
  /<!--[\s\S]*?(?:-->|$)|<![\s\S]*?>|<\?[\s\S]*?>|<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
const ATTRIBUTE =
  /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  colon: ":",
  tab: "\t",
  newline: "\n",
  nbsp: " ",
};

/** An attribute value as the browser reads it: character references decoded. */
function decodeEntities(value: string): string {
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi,
    (whole, ref: string) => {
      if (ref[0] === "#") {
        const hex = ref[1] === "x" || ref[1] === "X";
        const code = hex
          ? parseInt(ref.slice(2), 16)
          : parseInt(ref.slice(1), 10);
        return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
      }
      return NAMED_ENTITIES[ref.toLowerCase()] ?? whole;
    },
  );
}

/**
 * Whether a link may be followed: web and mail addresses, "#section", and relative paths. Not
 * javascript:, data:, vbscript: or any other scheme, however it is spelled.
 */
export function safeHref(href: string): boolean {
  const bare = decodeEntities(href).replace(/[\u0000- \u007f-\u009f]/g, "");
  const scheme = /^([^/?#]*?):/.exec(bare)?.[1];
  return scheme === undefined || /^(https?|mailto)$/i.test(scheme);
}

/** A relative picture path (one of the docs' own files): the only pictures a doc shows. */
const localSrc = (src: string) =>
  safeHref(src) &&
  !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(decodeEntities(src).trim());

function cleanAttributes(tag: string, raw: string): string {
  const allowed = ALLOWED[tag]!;
  let out = "";
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const name = match[1]!.toLowerCase();
    if (!allowed.includes(name)) continue;
    const value = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    if (name === "href") {
      if (safeHref(value)) out += ` href="${escapeHtml(value)}"`;
    } else if (name === "src") {
      // Not a src yet: the viewer fetches the picture through the staff-only route (no public URL).
      if (localSrc(value)) out += ` data-doc-src="${escapeHtml(value)}"`;
    } else if (name === "open") out += " open";
    else if (name === "id" || name === "name") {
      const id = value.replace(/[^\w:.-]/g, "");
      if (id) out += ` ${name}="${id}"`;
    } else if (
      ["width", "height", "colspan", "rowspan", "start"].includes(name)
    ) {
      if (/^\d{1,4}$/.test(value)) out += ` ${name}="${value}"`;
    } else if (name === "align") {
      if (/^(left|center|right)$/i.test(value))
        out += ` align="${value.toLowerCase()}"`;
    } else out += ` ${name}="${escapeHtml(value)}"`;
  }
  return out;
}

/**
 * HTML written in a doc, made safe: allowed tags (details, kbd, sup, br, tables, anchors…) keep only
 * their allowed attributes; scripts, styles, frames and their contents go; comments go; event
 * handlers, style attributes and javascript: links go. A "<placeholder>" that isn't HTML at all
 * ("<lesson title>") is prose, so it shows as text, marked as a placeholder.
 */
export function sanitizeHtml(raw: string): string {
  const html = dropDangerous(raw);
  let out = "";
  let last = 0;
  for (const match of html.matchAll(TAG)) {
    out += escapeText(html.slice(last, match.index));
    last = match.index + match[0].length;
    const [whole, closing, rawName, attributes = "", selfClosing] = match;
    if (!rawName) continue; // a comment, <!doctype…> or <?…?>
    const tag = rawName.toLowerCase();
    if (ALLOWED[tag]) {
      const isVoid = VOID_TAGS.has(tag);
      if (closing) out += isVoid ? "" : `</${tag}>`;
      else
        out += `<${tag}${cleanAttributes(tag, attributes)}>${selfClosing && !isVoid ? `</${tag}>` : ""}`;
    } else if (!OTHER_HTML.has(tag)) {
      out += `<code class="placeholder">${escapeHtml(whole)}</code>`;
    }
  }
  return out + escapeText(html.slice(last));
}

type Inline = { parser: { parseInline(tokens: Tokens.Generic[]): string } };

/**
 * Markdown to HTML for the docs. HTML written in a doc goes through sanitizeHtml, so a doc can't
 * put script or handlers into the admin page; Markdown links and pictures are checked the same way.
 * Headings get ids for "#section" links.
 */
const marked = new Marked({
  gfm: true,
  useNewRenderer: true,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return sanitizeHtml(text);
    },
    heading(this: Inline, token: Tokens.Heading) {
      const id = headingIds.get(token) ?? slug(token.text);
      return `<h${token.depth} id="${escapeHtml(id)}">${this.parser.parseInline(token.tokens)}</h${token.depth}>\n`;
    },
    link(this: Inline, { href, title, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      if (!safeHref(href)) return inner;
      return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ""}>${inner}</a>`;
    },
    image({ href, title, text }: Tokens.Image) {
      if (!localSrc(href))
        return safeHref(href)
          ? `<a href="${escapeHtml(href)}">${escapeHtml(text || href)}</a>`
          : escapeHtml(text);
      return `<img data-doc-src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ""}>`;
    },
  },
});

/** Each heading's id, as GitHub gives them: a repeated one gets "-1", "-2". */
const headingIds = new WeakMap<object, string>();

function lex(text: string) {
  const tokens = marked.lexer(text);
  const used = new Map<string, number>();
  marked.walkTokens(tokens, (token) => {
    if (token.type !== "heading") return;
    const base = slug((token as Tokens.Heading).text);
    let id = base;
    let again = used.get(base) ?? 0;
    while (used.has(id)) id = `${base}-${++again}`;
    used.set(base, again);
    used.set(id, used.get(id) ?? 0);
    headingIds.set(token, id);
  });
  return tokens;
}

export function renderMarkdown(text: string): string {
  return marked.parser(lex(text));
}

export interface DocSection {
  id: string;
  text: string;
}

/** A doc's "## " sections, for its "On this page" list (ids match the rendered headings). */
export function outline(text: string): DocSection[] {
  return lex(text)
    .filter(
      (token): token is Tokens.Heading =>
        token.type === "heading" && token.depth === 2,
    )
    .map((token) => ({
      id: headingIds.get(token)!,
      text: token.text
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[`*_]/g, ""),
    }));
}

/** Minutes to read, at about 230 words a minute (code and tables count as words too). */
export function readingMinutes(text: string): number {
  return Math.max(
    1,
    Math.round(text.split(/\s+/).filter(Boolean).length / 230),
  );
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

/** A path's folder: "docs/plans" for "docs/plans/a.md", "" for a top-level file. */
export const folderOf = (path: string) =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";

/** The contents folder that holds the repository's own Markdown (README, REFERENCE.md…). */
export const REPO_GROUP = "repository";
const inDocs = (path: string) => path.startsWith("docs/");
/** The contents folder a file is listed in. */
const groupOf = (path: string) => (inDocs(path) ? folderOf(path) : REPO_GROUP);

/** decodeURIComponent that leaves a malformed "%" alone instead of throwing. */
export function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Where a code file a doc mentions opens: GitHub, in a new tab (the Worker doesn't hold code). */
export const GITHUB_REPO = "https://github.com/bgoonz/MusicLab";
export const githubUrl = (path: string, folder = false, line = "") =>
  `${GITHUB_REPO}/${folder ? "tree" : "blob"}/main/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}${line ? `#L${line.replace("-", "-L")}` : ""}`;

export type DocLink =
  | { kind: "doc"; path: string; hash: string }
  /** A file elsewhere in the repository that exists: it opens on GitHub. */
  | { kind: "repo"; path: string; url: string }
  | { kind: "anchor"; hash: string }
  | { kind: "external"; href: string }
  /** A file elsewhere in the repository (code, config): not served here. */
  | { kind: "outside"; path: string }
  /** A folder of docs with no README: it opens in the contents. */
  | { kind: "folder"; path: string }
  /** A path inside docs/ that isn't there: a broken link. */
  | { kind: "broken"; path: string; hash: string };

/**
 * What a link in the doc at `from` points to. `known` says which paths the docs list has; asked about
 * "docs/plans/" (with the slash), it says whether that folder has any.
 */
export function resolveLink(
  from: string,
  href: string,
  known: (path: string) => boolean,
  repo: (path: string) => boolean = () => false,
): DocLink {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: "external", href };
  if (href.startsWith("#"))
    return { kind: "anchor", hash: safeDecode(href.slice(1)) };
  const [rawPath, hash = ""] = href.split("#") as [string, string?];
  const clean = safeDecode(rawPath.split("?")[0]!);
  const path = clean.startsWith("/")
    ? clean.slice(1)
    : join(folderOf(from), clean);
  // A folder link ("features/") opens its README when there is one.
  const target = known(path)
    ? path
    : known(join(path, "README.md"))
      ? join(path, "README.md")
      : null;
  if (target) return { kind: "doc", path: target, hash: safeDecode(hash) };
  if (known(`${path}/`)) return { kind: "folder", path };
  if (path === "docs" || path.startsWith("docs/"))
    return { kind: "broken", path, hash: safeDecode(hash) };
  if (path && repo(path))
    return { kind: "repo", path, url: githubUrl(path, false, lineOf(hash)) };
  if (path && repo(`${path}/`))
    return { kind: "repo", path, url: githubUrl(path, true) };
  return { kind: "outside", path };
}

/** "L12" or "L12-L20" in a GitHub-style link's hash, as "12" / "12-20". */
const lineOf = (hash: string) =>
  /^L(\d+)(?:-L(\d+))?$/.exec(hash)?.slice(1).filter(Boolean).join("-") ?? "";

/** A `known` for repository files: the paths git tracks, and (with a trailing slash) their folders. */
export function repoPaths(files: readonly string[]): (path: string) => boolean {
  const paths = new Set(files);
  for (const file of files)
    for (const folder of realFoldersAbove(file)) paths.add(`${folder}/`);
  return (path) => paths.has(path);
}

const realFoldersAbove = (path: string) => {
  const parts = folderOf(path).split("/").filter(Boolean);
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
};

/** What a backticked or plain mention of a file looks like: a path with a file extension (or a folder with "/"). */
const MENTION =
  /^(\.{1,2}\/)*[\w@][\w.+-]*(\/[\w.+-]+)*(\.[A-Za-z][\w]{0,7}(:\d+(-\d+)?|#[\w-]+)?|\/)$/;

/**
 * Resolves what a doc writes as text, not as a link: `docs/features/app/credits.md`, `../rules.md#deploying`,
 * `apps/worker/src/app.ts:120`, `firestore.rules`, `07-data-model.md`. Tried against the doc's own folder,
 * then the repository root, then a file name that only one file in the repository has. Only files that
 * exist resolve (null otherwise): docs open here, code opens on GitHub.
 */
export function mentionResolver(
  docs: readonly DocEntry[],
  repoFiles: readonly string[],
): (from: string, text: string) => DocLink | null {
  const known = knownPaths(docs);
  const repo = repoPaths(repoFiles);
  const byName = new Map<string, string | null>();
  for (const path of new Set([...docs.map((d) => d.path), ...repoFiles])) {
    const name = fileOf(path);
    byName.set(name, byName.has(name) ? null : path);
  }
  return (from, raw) => {
    const text = raw.trim();
    if (text.length > 200 || !MENTION.test(text)) return null;
    const line = /:(\d+(?:-\d+)?)$/.exec(text)?.[1] ?? "";
    const [path, hash = ""] = text.replace(/:\d+(-\d+)?$/, "").split("#") as [
      string,
      string?,
    ];
    const isFolder = path.endsWith("/");
    const bare = path.replace(/\/$/, "");
    const candidates = /^\.{1,2}\//.test(path)
      ? [join(folderOf(from), bare)]
      : [join(folderOf(from), bare), bare];
    if (!isFolder && !bare.includes("/")) {
      const only = byName.get(bare);
      if (only) candidates.push(only);
    }
    for (const candidate of candidates) {
      if (!candidate) continue;
      if (isFolder) {
        if (known(join(candidate, "README.md")))
          return { kind: "doc", path: join(candidate, "README.md"), hash: "" };
        if (known(`${candidate}/`)) return { kind: "folder", path: candidate };
        if (repo(`${candidate}/`))
          return {
            kind: "repo",
            path: candidate,
            url: githubUrl(candidate, true),
          };
      } else if (known(candidate))
        return { kind: "doc", path: candidate, hash };
      else if (repo(candidate))
        return {
          kind: "repo",
          path: candidate,
          url: githubUrl(candidate, false, line),
        };
    }
    return null;
  };
}

/** Plain-text spots that may name a file ("see firestore.rules."), for mentionResolver to check. */
export function findMentions(
  text: string,
): { start: number; end: number; text: string }[] {
  const out: { start: number; end: number; text: string }[] = [];
  for (const match of text.matchAll(
    /(^|[^\w/.@:-])((?:\.{1,2}\/)*[\w@][\w.+-]*(?:\/[\w.+-]+)*\.[A-Za-z]\w{0,7}(?:#[\w-]+)?)(?![\w/@-])/g,
  )) {
    const start = match.index + match[1]!.length;
    out.push({ start, end: start + match[2]!.length, text: match[2]! });
  }
  return out;
}

/** A `known` for resolveLink: the files in a list, and (with a trailing slash) their folders. */
export function knownPaths(
  docs: readonly DocEntry[],
): (path: string) => boolean {
  const paths = new Set(docs.map((d) => d.path));
  for (const doc of docs)
    for (const folder of foldersAbove(doc.path)) paths.add(`${folder}/`);
  return (path) => paths.has(path);
}

const WORDS: Record<string, string> = {
  ui: "UI",
  ux: "UX",
  ai: "AI",
  api: "API",
  ios: "iOS",
  pdf: "PDF",
  sdk: "SDK",
  faq: "FAQ",
};

/** A folder's name for people: "code-architecture" → "Code architecture", "ui-polish" → "UI polish". */
export function folderName(folder: string): string {
  const name = folder.slice(folder.lastIndexOf("/") + 1);
  if (name === "docs" && !folder.includes("/")) return "Docs";
  const words = name
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => WORDS[w.toLowerCase()] ?? w);
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Top-level folders in reading order: what's current first, old material last. Others go between. */
const FOLDER_ORDER = [
  "features",
  "code-architecture",
  "security",
  "reference",
  "proposals",
  "plans",
];
const FOLDERS_LAST = ["archive", "history", REPO_GROUP];
function folderRank(name: string): number {
  const first = FOLDER_ORDER.indexOf(name);
  if (first >= 0) return first;
  const last = FOLDERS_LAST.indexOf(name);
  return last >= 0 ? 1000 + last : 500;
}

const fileOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** In a folder: README first; numbered files ("07-data-model.md") by number; the rest by title. */
function compareDocs(a: DocEntry, b: DocEntry): number {
  const readme =
    Number(fileOf(b.path) === "README.md") -
    Number(fileOf(a.path) === "README.md");
  if (readme) return readme;
  const na = /^\d+/.exec(fileOf(a.path))?.[0];
  const nb = /^\d+/.exec(fileOf(b.path))?.[0];
  if (na && nb)
    return (
      Number(na) - Number(nb) || fileOf(a.path).localeCompare(fileOf(b.path))
    );
  if (na || nb) return na ? -1 : 1;
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

/** One folder of the contents: its own files, then its folders. */
export interface DocFolder {
  /** "docs/code-architecture" */
  folder: string;
  /** "Code architecture" */
  name: string;
  docs: DocEntry[];
  folders: DocFolder[];
  /** Files in it and every folder under it. */
  count: number;
}

/** The docs as nested folders, in reading order (docs/ itself is the root). */
export function contentsTree(docs: readonly DocEntry[]): DocFolder {
  const root: DocFolder = {
    folder: "docs",
    name: "Docs",
    docs: [],
    folders: [],
    count: 0,
  };
  const find = (folder: string): DocFolder => {
    if (folder === "docs" || (!inDocs(folder) && folder !== REPO_GROUP))
      return root;
    const parent = folder === REPO_GROUP ? root : find(folderOf(folder));
    let node = parent.folders.find((f) => f.folder === folder);
    if (!node) {
      node = {
        folder,
        name: folderName(folder),
        docs: [],
        folders: [],
        count: 0,
      };
      parent.folders.push(node);
    }
    return node;
  };
  for (const doc of docs) find(groupOf(doc.path)).docs.push(doc);
  const finish = (node: DocFolder, depth: number): number => {
    node.docs.sort(compareDocs);
    node.folders.sort((a, b) => {
      const an = fileOf(a.folder);
      const bn = fileOf(b.folder);
      return (
        (depth === 0 ? folderRank(an) - folderRank(bn) : 0) ||
        a.name.localeCompare(b.name)
      );
    });
    node.count =
      node.docs.length +
      node.folders.reduce((sum, f) => sum + finish(f, depth + 1), 0);
    return node.count;
  };
  finish(root, 0);
  return root;
}

/** Every doc in contents order: a folder's files, then its folders, depth first. */
export function readingOrder(tree: DocFolder): DocEntry[] {
  return [...tree.docs, ...tree.folders.flatMap(readingOrder)];
}

/** The folders from the root down to a path's folder ("docs", "docs/history", …). */
export function foldersAbove(path: string): string[] {
  if (!inDocs(path)) return ["docs", REPO_GROUP];
  const parts = folderOf(path).split("/");
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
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

export interface Related {
  /** Docs that link to this one. Empty when the Worker doesn't send links yet. */
  linksHere: DocEntry[];
  /** Docs this one links to. */
  linkedFromHere: DocEntry[];
  /** Other docs in the same folder, in contents order. */
  sameFolder: DocEntry[];
  /** Links in this doc to a path inside docs/ that isn't there. */
  broken: string[];
}

/** What a doc is connected to: links both ways, its folder, and its broken links. */
export function relatedDocs(
  entry: DocEntry,
  text: string,
  docs: readonly DocEntry[],
): Related {
  const byPath = new Map(docs.map((d) => [d.path, d]));
  const known = knownPaths(docs);
  const targets = (from: string, links: readonly string[]) =>
    links.map((href) => resolveLink(from, href, known));
  const out = targets(entry.path, linkTargets(text));
  const unique = (list: DocEntry[]) =>
    [...new Set(list)].filter((d) => d.path !== entry.path);
  const order = readingOrder(contentsTree(docs));
  return {
    linksHere: unique(
      docs.filter(
        (d) =>
          d.links &&
          targets(d.path, d.links).some(
            (t) => t.kind === "doc" && t.path === entry.path,
          ),
      ),
    ).sort(compareDocs),
    linkedFromHere: unique(
      out.flatMap((t) => (t.kind === "doc" ? [byPath.get(t.path)!] : [])),
    ),
    sameFolder: order.filter(
      (d) => folderOf(d.path) === folderOf(entry.path) && d.path !== entry.path,
    ),
    broken: [
      ...new Set(out.flatMap((t) => (t.kind === "broken" ? [t.path] : []))),
    ],
  };
}

/** Docs whose title or path has every word of the query. */
export function filterDocs(
  docs: readonly DocEntry[],
  query: string,
): DocEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...docs];
  return docs.filter((doc) => {
    const hay =
      `${doc.title} ${doc.path} ${doc.path.replace(/[-_/]/g, " ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
