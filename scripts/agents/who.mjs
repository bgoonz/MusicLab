// Who is on what: the unfinished work on this computer, whichever Claude account or other tool is doing it
// (`npm run who`, before picking an area). One entry for every worktree beside the main checkout and every local
// branch with commits that aren't on main, newest first, the quiet ones at the end. It keeps no list and writes
// nothing: each run works it out again from git, the land line and the accounts' session files.
//   npm run who             to read
//   npm run who -- --json   the same, for a script
// The account comes from which one has the newest session file for the worktree's folder:
// `~/.claude/projects/<path with dashes>` is the desktop app, `~/.claude-t3/...` is T3. Only names and times are
// looked at there, never what is in a file. A chat that runs in the main checkout and works in a worktree by
// path leaves nothing to tell it by, so that worktree is "unknown", and the last lines say how many such chats
// there are. Work on another computer or in the cloud isn't here.
import { execFile } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { fileId, isAlive } from "../release/landing/land-queue.mjs";
import { lockHeld } from "../machine/lockf.mjs";
import { commonDir, topLevel } from "../machine/shared-dir.mjs";
import { parseWorktrees } from "../status.mjs";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Touched this recently counts as active now. */
export const ACTIVE_MS = 15 * MINUTE;
/** Untouched this long goes in the group at the end. */
export const QUIET_MS = 2 * DAY;
/** How many git commands run at once. */
const AT_ONCE = 8;

/**
 * @typedef {{ name: string, dir: string }} Account
 * @typedef {{ newest: number, sessions: number[], agents: Map<string, number> }} Activity
 * @typedef {{ branch: string | null, folder: string | null, head: string }} Work
 * @typedef {{
 *   branch: string | null, folder: string | null, here: boolean, account: string, touched: string | null,
 *   active: boolean, quiet: boolean, ahead: number, uncommitted: number, about: string,
 *   landing: "now" | "signed up" | null
 * }} Row
 * @typedef {{ account: string, lastDay: number, newest: string | null, active: boolean }} MainChats
 */

/** The Claude accounts on this computer. @param {string} home @returns {Account[]} */
export const accountsIn = (home) => [
  { name: "app", dir: join(home, ".claude") },
  { name: "T3", dir: join(home, ".claude-t3") },
];

/** @param {string} path */
const mtime = (path) => {
  try {
    return lstatSync(path).mtimeMs;
  } catch {
    return 0;
  }
};

/** @param {string} dir */
const list = (dir) => {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
};

/** A path as Claude Code names its session folder. @param {string} path */
export const dashed = (path) => path.replace(/[^A-Za-z0-9]/g, "-");

/**
 * An account's session folders for one checkout. A folder inside the project is matched from the project's own
 * name on, as the project can be reached by more than one path (`~/Documents/Music Tool` is a link to it).
 * @param {string[]} names the account's session folders @param {string} main @param {string} folder
 */
export function sessionFolders(names, main, folder) {
  const inside = relative(main, folder);
  if (inside.startsWith("..") || /^([A-Za-z]:|[\\/])/.test(inside))
    return names.filter((n) => n === dashed(folder));
  const tail = dashed(`/${basename(main)}${inside && `/${inside}`}`);
  return names.filter((n) => n.endsWith(tail));
}

/**
 * When an account's chats last did something in these session folders: each chat's own file and its subagents'.
 * File names and times only. @param {string} projects @param {string[]} folders @returns {Activity}
 */
export function activity(projects, folders) {
  /** @type {Activity} */
  const found = { newest: 0, sessions: [], agents: new Map() };
  for (const folder of folders) {
    const dir = join(projects, folder);
    for (const name of list(dir)) {
      if (!name.endsWith(".jsonl")) continue;
      let at = mtime(join(dir, name));
      const subagents = join(dir, name.slice(0, -".jsonl".length), "subagents");
      for (const agent of list(subagents)) {
        if (!agent.endsWith(".jsonl")) continue;
        const when = mtime(join(subagents, agent));
        found.agents.set(agent.slice(0, -".jsonl".length), when);
        at = Math.max(at, when);
      }
      found.sessions.push(at);
      found.newest = Math.max(found.newest, at);
    }
  }
  return found;
}

/** The entries under **Who is on what** in a HANDOFF.md, each as one line. @param {string} handoff */
export function whoLines(handoff) {
  const lines = handoff.split(/\r?\n/);
  const start = lines.findIndex((l) => /^- \*\*Who is on what\*\*/.test(l));
  /** @type {string[]} */
  const entries = [];
  if (start < 0) return entries;
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    if (/^\s+- /.test(line)) entries.push(line.replace(/^\s+- /, "").trim());
    else if (entries.length && line.trim())
      entries.push(`${entries.pop()} ${line.trim()}`);
  }
  return entries;
}

/**
 * The branch's own line: one it added that names its branch or folder, or the only one it added.
 * @param {string[]} lines @param {string[]} others lines it started from @param {(string | null)[]} names
 */
export function ownLine(lines, others, names) {
  const added = lines.filter((l) => !others.includes(l));
  const named = added.find((l) => names.some((n) => n && l.includes(n)));
  const line = named ?? (added.length === 1 ? added[0] : undefined);
  return line?.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "");
}

/** The paths in `git status --porcelain -z`. @param {string} out */
export function changedPaths(out) {
  const fields = out.split("\0");
  const paths = [];
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i] ?? "";
    if (!field) continue;
    paths.push(field.slice(3));
    if (/^(R|C|.R|.C)/.test(field)) i++; // the old name follows
  }
  return paths;
}

/**
 * Where a branch stands in the land line. Reads the sign-up sheet without making or clearing anything.
 * @param {string} shared @param {string | null} branch @param {string[]} landing the branches landing now
 * @param {(pid: number) => boolean} alive @returns {Row["landing"]}
 */
export function landState(shared, branch, landing, alive = isAlive) {
  if (!branch) return null;
  if (landing.includes(branch)) return "now";
  try {
    const file = join(shared, "land-queue", `${fileId(branch)}.json`);
    const w = JSON.parse(readFileSync(file, "utf8"));
    return w.branch === branch && alive(w.pid) ? "signed up" : null;
  } catch {
    return null;
  }
}

/** The branches of the landing going on now. @param {string} shared */
function landingNow(shared) {
  try {
    const file = join(shared, "land-holder.json");
    const holder = JSON.parse(readFileSync(file, "utf8"));
    return lockHeld(join(shared, "land.lock"))
      ? String(holder.branch).split(" + ")
      : [];
  } catch {
    return [];
  }
}

/**
 * Every worktree but the main checkout, and every branch without one. A landing takes its worktree off its
 * branch for a while, so a worktree on no branch gets back the free branch it is named after or stands on.
 * @param {{ path: string, head: string, branch: string | null }[]} trees
 * @param {{ branch: string, head: string }[]} branches the ones not on main @returns {Work[]}
 */
export function pairUp(trees, branches) {
  const taken = new Set(trees.map((t) => t.branch));
  /** @type {Work[]} */
  const work = trees.map((t) => {
    if (t.branch) return { branch: t.branch, folder: t.path, head: t.head };
    const free = branches.filter((b) => !taken.has(b.branch));
    const own =
      free.find((b) => b.branch.replace(/^[^/]+\//, "") === basename(t.path)) ??
      free.find((b) => b.head === t.head);
    if (own) taken.add(own.branch);
    return {
      branch: own?.branch ?? null,
      folder: t.path,
      head: own?.head ?? t.head,
    };
  });
  for (const b of branches)
    if (!taken.has(b.branch)) work.push({ ...b, folder: null });
  return work;
}

/** Runs `fn` over the items, a few at a time. @template T, R @param {T[]} items @param {(item: T) => Promise<R>} fn */
async function eachOf(items, fn) {
  /** @type {R[]} */
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(/** @type {T} */ (items[i]));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return results;
}

const run = promisify(execFile);

/** A git command's output, "" if it fails. It never refreshes the index. @param {string} cwd @param {string[]} args */
async function read(cwd, args) {
  try {
    const { stdout } = await run("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
    });
    return stdout;
  } catch {
    return "";
  }
}

/**
 * Everything unfinished, newest first.
 * @param {string} cwd
 * @param {{ accounts?: Account[], now?: number, alive?: (pid: number) => boolean }} [options]
 * @returns {Promise<{ rows: Row[], mainChats: MainChats[] }>}
 */
export async function findWork(cwd, options = {}) {
  const {
    accounts = accountsIn(homedir()),
    now = Date.now(),
    alive = isAlive,
  } = options;
  const here = topLevel(cwd);
  const shared =
    process.env.PRACTICE_LAB_SHARED_DIR ?? join(commonDir(cwd), "practice-lab");
  const base = (await read(cwd, ["rev-parse", "-q", "--verify", "main"]))
    ? "main"
    : "origin/main";
  const [first, ...others] = parseWorktrees(
    await read(cwd, ["worktree", "list", "--porcelain"]),
  );
  const main = first?.path ?? here;
  const branches = (
    await read(cwd, [
      "for-each-ref",
      `--no-merged=${base}`,
      "--format=%(refname:short) %(objectname)",
      "refs/heads",
    ])
  )
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [branch = "", head = ""] = line.split(" ");
      return { branch, head };
    })
    .filter((b) => b.branch !== first?.branch);

  const homes = accounts.map(({ name, dir }) => {
    const projects = join(dir, "projects");
    const names = list(projects);
    const chats = activity(projects, sessionFolders(names, main, main));
    return { name, projects, names, chats };
  });
  /** Who was last in a folder, and when. @param {string} folder */
  const lastIn = (folder) => {
    let account = "unknown";
    let at = 0;
    for (const { name, projects, names, chats } of homes) {
      const own = activity(projects, sessionFolders(names, main, folder));
      // A subagent's worktree is named after its file, under the chat that started it.
      const when = Math.max(
        own.newest,
        chats.agents.get(basename(folder)) ?? 0,
      );
      if (when > at) [account, at] = [name, when];
    }
    return { account, at };
  };
  const landing = landingNow(shared);
  const mainLines = whoLines(await read(cwd, ["show", `${base}:HANDOFF.md`]));

  const rows = await eachOf(
    pairUp(
      others.filter((t) => existsSync(t.path)),
      branches,
    ),
    async ({ branch, folder, head }) => {
      const commits = (
        await read(cwd, ["log", "--format=%ct %p%x09%s", `${base}..${head}`])
      )
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [meta = "", ...subject] = line.split("\t");
          const [at, ...parents] = meta.split(" ");
          return {
            at: Number(at) * 1000,
            merge: parents.length > 1,
            subject: subject.join("\t"),
          };
        });
      const changed = folder
        ? changedPaths(await read(folder, ["status", "--porcelain", "-z"]))
        : [];
      if (!branch && !commits.length && !changed.length) return null; // main checked out to look at or to release

      let handoff = "";
      try {
        if (folder) handoff = readFileSync(join(folder, "HANDOFF.md"), "utf8");
      } catch {
        /* none there */
      }
      if (!folder) handoff = await read(cwd, ["show", `${head}:HANDOFF.md`]);
      const lines = whoLines(handoff);
      let line;
      if (lines.some((l) => !mainLines.includes(l))) {
        const fork = (await read(cwd, ["merge-base", base, head])).trim();
        const before = whoLines(
          await read(cwd, ["show", `${fork}:HANDOFF.md`]),
        );
        line = ownLine(
          lines,
          [...mainLines, ...before],
          [branch, folder && basename(folder)],
        );
      }

      const session = folder ? lastIn(folder) : { account: "unknown", at: 0 };
      const touched = Math.max(
        session.at,
        ...commits.map((c) => c.at),
        ...changed.map((p) => mtime(join(folder ?? "", p))),
        folder ? mtime(join(folder, ".git")) : 0, // when the worktree was made
      );
      const age = now - touched;
      return {
        branch,
        folder,
        here: folder === here,
        account: session.account,
        touched: touched ? new Date(touched).toISOString() : null,
        active: age < ACTIVE_MS,
        quiet: age > QUIET_MS,
        ahead: commits.length,
        uncommitted: changed.length,
        about:
          line ??
          (commits.find((c) => !c.merge) ?? commits[0])?.subject ??
          "no commits yet, or all of them landed",
        landing: landState(shared, branch, landing, alive),
      };
    },
  );
  return {
    rows: rows
      .filter((r) => r !== null)
      .sort((a, b) => (b.touched ?? "").localeCompare(a.touched ?? "")),
    mainChats: homes
      .filter((h) => h.chats.newest)
      .map(({ name, chats }) => ({
        account: name,
        lastDay: chats.sessions.filter((at) => now - at < DAY).length,
        newest: new Date(chats.newest).toISOString(),
        active: now - chats.newest < ACTIVE_MS,
      })),
  };
}

/** @param {string | null} iso @param {number} now */
export function ago(iso, now) {
  if (!iso) return "no date";
  const age = Math.max(0, now - Date.parse(iso));
  if (age < HOUR) return `${Math.round(age / MINUTE)} min ago`;
  if (age < QUIET_MS) return `${Math.round(age / HOUR)} h ago`;
  return `${Math.round(age / DAY)} days ago`;
}

/** @param {string} text @param {number} width */
const clip = (text, width) =>
  text.length > width ? `${text.slice(0, width - 1)}…` : text;

/** @param {Row} row @param {number} now @param {number} width */
function describe(row, now, width) {
  const folder = row.folder && basename(row.folder);
  const same = folder === row.branch?.replace(/^[^/]+\//, "");
  const where = !folder ? ", no folder" : same ? "" : `, in ${folder}`;
  const facts = [
    row.account,
    row.active ? "active now" : ago(row.touched, now),
    `${row.ahead} ahead`,
    ...(row.uncommitted ? [`${row.uncommitted} uncommitted`] : []),
    ...(row.landing === "now" ? ["landing now"] : []),
    ...(row.landing === "signed up" ? ["signed up to land"] : []),
  ];
  return [
    `${row.branch ?? "(no branch)"}${where}${row.here ? " (you are here)" : ""}`,
    `  ${facts.join(" · ")}`,
    clip(`  ${row.about}`, width),
  ].join("\n");
}

/** @param {Awaited<ReturnType<typeof findWork>>} work @param {number} now @param {number} width */
export function format({ rows, mainChats }, now, width) {
  const current = rows.filter((r) => !r.quiet);
  const quiet = rows.filter((r) => r.quiet);
  const out = [
    `Unfinished work on this computer: ${rows.length}, newest first.\nA folder is named only when it isn't the branch's own name.`,
    current.map((r) => describe(r, now, width)).join("\n"),
  ];
  if (quiet.length)
    out.push(
      `Quiet for over two days: ${quiet.length}\n${quiet.map((r) => describe(r, now, width)).join("\n")}`,
    );
  if (mainChats.length)
    out.push(
      [
        "Chats in the main checkout (which branch they work on can't be told):",
        ...mainChats.map(
          (c) =>
            `  ${c.account}: ${c.lastDay} in the last day, newest ${c.active ? "active now" : ago(c.newest, now)}`,
        ),
      ].join("\n"),
    );
  return out.join("\n\n");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const work = await findWork(process.cwd());
  console.log(
    process.argv.includes("--json")
      ? JSON.stringify(work, null, 2)
      : format(work, Date.now(), process.stdout.columns || 100),
  );
}
