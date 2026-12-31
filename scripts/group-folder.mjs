// Moves a crowded folder's files into subfolders (docs/plans/folder-grouping.md) and fixes every path that
// follows, so a folder can be redone on the newest main in a minute. A one-off: it goes with the last folder.
//   node scripts/group-folder.mjs check <folder>   every file has exactly one place, nothing changes
//   node scripts/group-folder.mjs moves <folder>   git mv, import paths, and paths in the code's own strings
//   node scripts/group-folder.mjs refs <folder>    then, in a commit of its own: comments, docs and skills. A comment
//                                                  in a part the moves don't ship is listed and left (add "all")
// All of it again on a newer main: sh scripts/group-folder-redo.sh. The places are in group-folder.lists.mjs. `moves` prints "look:" for what it can't decide by itself.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dirname, join, normalize, relative } from "node:path/posix";
import { pathToFileURL } from "node:url";
import { LISTS } from "./group-folder.lists.mjs";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const tracked = () => git("ls-files").split("\n");

const CODE = /\.(swift|java|kt|ts|tsx|mts|mjs|js|jsx|css|html|py|sh|json|yml|yaml|toml)$/;
/** Notes of what was, published files (the sounds' licences are part of their fingerprint), and files whose change means more than words (docs/plans/folder-grouping.md). */
const KEEP = /^(docs\/(log|archive)\/|services\/|apps\/worker\/migrations\/|templates\/[^/]+\.html$|apps\/[^/]+\/public\/|scripts\/group-folder|\.claude\/settings|pnpm-lock|docs\/plans\/(code\/)?folder-grouping\.md)/;
/** Tests about made-up files that happen to have real names. */
const MADE_UP =
  /^(scripts\/(checks\/|release\/)?(release-select|e2e-changed|land|land-docs|land-pending|deploy-guard|github-browser|checks|coordination)\.test\.ts|apps\/web\/src\/admin\/(docs\/)?docs\.test\.ts|apps\/web\/src\/admin\/(system\/)?change-log\.test\.ts|apps\/web\/src\/admin\/DevAdminPage\.tsx|tests\/e2e\/(people\/)?admin-docs\.spec\.ts)$/;

/** `KeepScore.module.css` → `KeepScore`: a test, styles and texts go where their file goes. */
export function stemOf(name) {
  let stem = name.replace(/\.[a-z0-9]+$/i, "");
  for (let last; last !== stem; ) {
    last = stem;
    stem = stem.replace(/\.(test|spec|module|messages|fixture|test-helper|d)$/, "");
  }
  return stem.replace(/-module$/, "");
}

/** Old path → new path, what's wrong with the list, and names in it whose file is gone (main deleted it, or an older main lacks it). */
export function placesFor(folder, list, files) {
  const at = new Map();
  const problems = [];
  const gone = [];
  for (const [sub, names] of Object.entries(list.groups))
    for (const name of names.trim().split(/\s+/)) {
      if (at.has(name)) problems.push(`${name} is listed twice`);
      at.set(name, sub);
    }
  const used = new Set();
  const moves = new Map();
  for (const file of files) {
    if (dirname(file) !== folder) continue;
    const name = file.slice(folder.length + 1);
    const stem = at.has(name) ? name : stemOf(name);
    const sub = at.get(stem);
    used.add(stem);
    if (sub === undefined) problems.push(`${name} has no place`);
    else if (sub !== "top") moves.set(file, `${folder}/${sub}/${name}`);
  }
  for (const name of at.keys())
    if (!used.has(name)) gone.push(name);
  return { moves, problems, gone };
}

const EXTENSIONS = ["", ".ts", ".tsx", ".mjs", ".js"];
/** A file or folder of this repository, or one that is built and may not be there yet. */
function isThere(abs) {
  if (abs.startsWith("..")) return false;
  if (EXTENSIONS.some((ext) => existsSync(abs + ext))) return true;
  return spawnSync("git", ["check-ignore", "-q", abs]).status === 0;
}
const dotted = (path) => (path.startsWith(".") ? path : `./${path}`);

/** A relative path in `from`, as it must read once files have moved. */
function moved(moves, from, spec) {
  const [, path, tail] = /^([^?#$*{]*)([\s\S]*)$/.exec(spec);
  // Only whole folders before a `*` or `${`: the rest of the name stays with the tail.
  const cut = /^[$*{]/.test(tail) ? path.lastIndexOf("/") + 1 : path.length;
  const base = path.slice(0, cut);
  const slash = base.endsWith("/");
  const abs = normalize(join(dirname(from), base)).replace(/\/$/, "");
  // Not a path at all, such as what a test pretends a file says: leave it.
  if (!isThere(abs)) return spec;
  let target = abs;
  if (!slash)
    for (const ext of EXTENSIONS)
      if (moves.has(abs + ext)) {
        const to = moves.get(abs + ext);
        target = ext ? to.slice(0, -ext.length) : to;
        break;
      }
  const home = dirname(moves.get(from) ?? from);
  if (home === dirname(from) && target === abs) return spec;
  const rel = dotted(relative(home, target) || ".");
  return rel + (slash ? "/" : "") + path.slice(cut) + tail;
}

/** What comes just before a string that is a path from this file. */
const BEFORE =
  /(?:\bfrom|\bimport|\bimport\(|\brequire\(|\b(?:mock|doMock|unmock|doUnmock|importActual|importOriginal)(?:<[^()]*(?:\([^()]*\))?[^()]*>)?\(|\bnew URL\(|@import|\bcomposes:[^;"']*from|\burl\(|(?:import\.meta\.dirname|__dirname|dirname\(fileURLToPath\(import\.meta\.url\)\)),)\s*$/;

function relativePaths(text, file, moves, look) {
  const fix = (at, all, quote, bang, spec) => {
    const next = moved(moves, file, spec);
    // Made up in a test, or wrong.
    if (moves.has(file) && next === spec && /^\.\.?\//.test(spec) && !isThere(normalize(join(dirname(file), spec.replace(/[?#$*{].*$/, "")))))
      look.push(`${file}: no such file: ${all}`);
    return `${quote}${bang}${next}${quote}`;
  };
  // import.meta.glob takes one pattern or a list of them.
  let out = text.replace(
    /import\.meta\.glob(?:<[^>]*>+)?\(\s*(?:\[[^\]]*\]|["'][^"']*["'])/g,
    (call) =>
      call.replace(/(["'])(!?)(\.\.?\/[^"']*)\1/g, (all, q, bang, spec) => fix(0, all, q, bang, spec)),
  );
  const globs = [...out.matchAll(/import\.meta\.glob(?:<[^>]*>+)?\(\s*(?:\[[^\]]*\]|["'][^"']*["'])/g)].map((m) => [m.index, m.index + m[0].length]);
  out = out.replace(/(["'`])(\.\.?(?:\/[^"'`\n]*)?|[\w-]+(?:\.[\w-]+)+)\1/g, (all, q, spec, at) => {
    if (globs.some(([a, b]) => at >= a && at < b)) return all;
    const before = out.slice(Math.max(0, at - 160), at);
    const known = BEFORE.test(before);
    // A bare name is a path only after dirname ("heavy.sh" beside this file).
    if (!spec.startsWith(".")) return known && /,\s*$/.test(before) ? fix(at, all, q, "", spec).replace(/^(["'`])\.\//, "$1") : all;
    if (known) return fix(at, all, q, "", spec);
    if (moved(moves, file, spec) !== spec && spec.length > 3 && existsSync(join(dirname(file), spec.replace(/[?#$].*$/, ""))))
      look.push(`${file}: ${all}`);
    return all;
  });
  return out;
}

/** Every way a moved file is named from elsewhere: from the root, from the app, or from its
 * package. Not after `<commit>:` or `<commit> (`, which read the file as it was. */
function mentions(folder, moves) {
  const parts = folder.split("/");
  const rewrites = new Map();
  const least = folder.startsWith("packages/") ? parts.length - 1 : parts.length;
  for (const [from, to] of moves)
    for (let skip = 0; skip < least; skip++) {
      const cut = parts.slice(0, skip).join("/").length + (skip ? 1 : 0);
      rewrites.set(from.slice(cut), to.slice(cut));
    }
  const names = [...rewrites.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.]/g, "\\."));
  const re = new RegExp(`(?<![\\w@-])(?<![\\w@.-]/)(?<![0-9a-f]{7}:|[0-9a-f]{8} \\(|\\}:)(${names.join("|")})(?![\\w-])`, "g");
  // `src/x.ts` means this package's own file only inside the package.
  const own = parts[0] === "packages" ? new Map([...moves].map(([a, b]) => [a.slice(a.indexOf("/src/") + 1), b.slice(b.indexOf("/src/") + 1)])) : null;
  const ownRe = own && new RegExp(`(?<![\\w@-])(?<![\\w@.-]/)(?<![0-9a-f]{7}:|[0-9a-f]{8} \\(|\\}:)(${[...own.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.]/g, "\\.")).join("|")})(?![\\w-])`, "g");
  const inside = parts.slice(0, 2).join("/") + "/";
  return (file, text) => {
    let out = text.replace(re, (name) => rewrites.get(name));
    if (own && file.startsWith(inside)) out = out.replace(ownRe, (name) => own.get(name));
    return out;
  };
}

/** A test's name is compared before and after, so it stays as it is, even when it names a file. */
const TEST_NAME = /^\s*(describe|test|it)(\.\w+)*(\(|$)/;
const COMMENT = /^\s*(\/\/|\/?\*|#(?!!)|<!--)/;
/** Applies `change` to the code of a file, or to its comments. */
function lines(text, wanted, change) {
  return text
    .split("\n")
    .map((line) => {
      if (COMMENT.test(line)) return wanted === "comments" ? change(line) : line;
      const at = line.search(/(^|\s)\/\/ /);
      const [code, note] = at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at)];
      return wanted === "comments" ? code + change(note) : change(code) + note;
    })
    .join("\n");
}

/** Old places a regular expression names (`/services\/live\.ts$/`). Nothing rewrites those, and one that stops
 * matching says nothing: a page.route no longer answers. Each needs a line in the list's `edits`. */
export function patterns(folder, moves, file, text) {
  const parts = folder.split("/");
  const home = parts.slice(parts.at(-1) === "src" ? -2 : -1).join("/");
  const places = new Map([...moves].map(([from, to]) => [stemOf(from.split("/").pop()), dirname(to).slice(folder.length + 1)]));
  const re = new RegExp(`(?<![\\w-])${home.replace("/", "\\\\{0,2}/")}\\\\{0,2}/[^\\s"'\`]*`, "g");
  const found = [];
  text.split("\n").forEach((line, i) => {
    for (const [path] of line.matchAll(re)) {
      if (!path.includes("\\")) continue;
      const plain = path.replace(/\\+([/.])/g, "$1").slice(home.length + 1);
      if (plain.split(/[^\w-]+/).some((name) => places.has(name) && !plain.includes(`${places.get(name)}/`)))
        found.push(`${file}:${i + 1}: a pattern with an old path: ${path}`);
    }
  });
  return found;
}

/** The newer main's HANDOFF.md, with the entries only this branch has (not in the main it already holds) first under Latest. */
export function handoffWith(own, was, now) {
  const entries = (text) => text.split(/^(?=#{2,3} )/m).filter((part) => /^(### |## Latest — )/.test(part));
  const title = (entry) => entry.split("\n")[0];
  const known = new Set([...entries(was), ...entries(now)].map(title));
  const mine = entries(own).filter((entry) => !known.has(title(entry)));
  // Newer entries are headings of their own ("## Latest — …"); older ones are ### under "## Latest".
  const put = (text, kind, at) => {
    const own = mine.filter((entry) => entry.startsWith(kind)).map((entry) => `${entry.trimEnd()}\n\n`).join("");
    if (!own) return text;
    if (!at.test(text)) throw new Error(`HANDOFF.md has no place for its "${kind}" entries`);
    return text.replace(at, (heading) => (kind === "### " ? heading + own : own + heading));
  };
  return put(put(now, "### ", /^## Latest\n+/m), "## Latest — ", /^## Latest\b/m);
}

/** Says whether changing `file` would ship a part that this branch's commits don't already ship. */
async function shipsMore() {
  const at = (name, sub) => pathToFileURL(resolve([`scripts/${name}`, `scripts/${sub}/${name}`].find((f) => existsSync(f)))).href;
  const { partsFor } = await import(at("deploy-parts.mjs", "release"));
  const { readSources } = await import(at("release-select.mjs", "checks"));
  const sources = readSources(process.cwd());
  const ships = partsFor(git("diff", "--name-only", "--no-renames", "origin/main...HEAD").split("\n"), sources).parts;
  return (file) => partsFor([file], sources).parts.filter((part) => !ships.includes(part));
}

async function run(command, folder, extra) {
  const list = LISTS[folder];
  if (!list) throw new Error(`No list for ${folder}. There are: ${Object.keys(LISTS).join(", ")}`);
  const files = tracked();
  if (command === "refs") {
    // The files have moved: work the old paths out from the new ones.
    const moves = new Map();
    for (const sub of Object.keys(list.groups))
      for (const file of files)
        if (sub !== "top" && dirname(file) === `${folder}/${sub}` && list.groups[sub].trim().split(/\s+/).some((n) => n === stemOf(file.split("/").pop()) || n === file.split("/").pop()))
          moves.set(`${folder}/${file.split("/").pop()}`, file);
    // Without this, an empty list of names would match everywhere.
    if (!moves.size) throw new Error(`${folder} isn't grouped yet: run "moves" first`);
    const mention = mentions(folder, moves);
    const more = extra === "all" ? () => [] : await shipsMore();
    let changed = 0;
    for (const file of files) {
      if (KEEP.test(file) || !existsSync(file) || !(CODE.test(file) || /\.md$/.test(file))) continue;
      const text = readFileSync(file, "utf8");
      const next = /\.md$/.test(file) ? mention(file, text) : MADE_UP.test(file) ? text : lines(text, "comments", (l) => mention(file, l));
      if (next === text) continue;
      const parts = more(file);
      if (parts.length) { console.log(`left (would ship ${parts.join(", ")}): ${file}`); continue; }
      writeFileSync(file, next);
      changed++;
    }
    console.log(`${changed} files name the new places`);
    return;
  }
  const { moves, problems, gone } = placesFor(folder, list, files);
  const counts = {};
  for (const to of moves.values()) counts[dirname(to).slice(folder.length + 1)] = (counts[dirname(to).slice(folder.length + 1)] ?? 0) + 1;
  console.log(folder, moves.size, "to move", JSON.stringify(counts));
  if (problems.length) throw new Error(problems.join("\n"));
  for (const name of gone) console.log(`look: ${folder}: ${name} is listed, but its file is gone`);
  // Nothing left here: grouped already.
  if (command === "check" || !moves.size) return;
  const mention = mentions(folder, moves);
  const look = [];
  const next = new Map();
  for (const file of files) {
    if (KEEP.test(file) || !CODE.test(file)) continue;
    const text = readFileSync(file, "utf8");
    let out = /\.(json|py|sh|ya?ml|toml|html)$/.test(file) ? text : lines(text, "code", (l) => l) && relativePaths(text, file, moves, look);
    if (!MADE_UP.test(file)) out = lines(out, "code", (l) => (TEST_NAME.test(l) ? l : mention(file, l)));
    if (out !== text) next.set(file, out);
  }
  // Links must open everywhere, the log and archive included, whose words stay as they were.
  for (const file of files.filter((f) => /\.md$/.test(f) && !f.startsWith("services/"))) {
    const text = readFileSync(file, "utf8");
    const out = text.replace(/(\]\(<?|^\[[^\]]+\]: +<?|(?:href|src)=")(?![\w+.-]+:|#|\/)([^)#\s>"]+)/gm, (all, before, path) => {
      const abs = normalize(join(dirname(file), path));
      const slash = abs.endsWith("/") ? "/" : "";
      const to = moves.get(abs) ?? abs.replace(/\/$/, "");
      if (abs.startsWith("..") || !existsSync(decodeURI(abs)) || (to === abs && !moves.has(file))) return all;
      return before + (relative(dirname(moves.get(file) ?? file), to) || ".") + slash;
    });
    if (out !== text) next.set(file, out);
  }
  for (const [where, old, now, missing] of list.edits ?? []) {
    const file = where.split("|").find((f) => existsSync(f));
    if (!file) { look.push(`${where}: has an edit in the list, but the file is gone`); continue; }
    const text = next.get(file) ?? readFileSync(file, "utf8");
    // Done already: this main has the first grouping and this list moves more of the same folder.
    if (!text.includes(old) && (missing || text.includes(now))) continue;
    if (text.split(old).length !== 2) throw new Error(`${file}: expected once, found ${text.split(old).length - 1}: ${old}`);
    next.set(file, text.replace(old, () => now));
  }
  for (const file of files)
    if (!KEEP.test(file) && CODE.test(file) && !MADE_UP.test(file)) look.push(...patterns(folder, moves, moves.get(file) ?? file, next.get(file) ?? readFileSync(file, "utf8")));
  for (const [from, to] of moves) {
    if (existsSync(to)) throw new Error(`${to} is already there`);
    mkdirSync(dirname(to), { recursive: true });
    git("mv", from, to);
  }
  for (const [file, text] of next) writeFileSync(moves.get(file) ?? file, text);
  for (const [from, to] of moves)
    if (/import\.meta\.(dirname|url)|__dirname/.test(readFileSync(to, "utf8"))) look.push(`${to}: finds its own folder`);
  for (const line of look) console.log("look:", line);
  git("add", "--", ...new Set([...moves.values(), ...[...next.keys()].map((f) => moves.get(f) ?? f)]));
}

const [command, folder, extra, now] = process.argv.slice(2);
if (command === "handoff") {
  // handoff <this branch's> <the old main's> <the newer main's, changed in place>
  writeFileSync(now, handoffWith(...[folder, extra, now].map((file) => readFileSync(file, "utf8"))));
} else if (["check", "moves", "refs"].includes(command)) await run(command, folder, extra);
else console.error("node scripts/group-folder.mjs check|moves|refs <folder>");
