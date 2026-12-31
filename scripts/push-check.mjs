// The push check (.githooks/pre-push, through push-check-run.mjs): the repository is public and a push can't be taken
// back, so every push is held against this list first. Git gives the remote's name and address as arguments, and
// one line for each branch: <local ref> <local commit> <remote ref> <remote commit>.
//
//   Where:  Practice Lab's own GitHub address; one branch at a time: main, or a claude/... branch under its own name.
//           Never a tag, a delete or a forced push.
//   main:   this computer's main, ending in a landing (land.jsonl), with nothing still waiting to go live
//           (land-pending.json). A record that can't be read counts as waiting. A claude/ branch cut from main waits too,
//           as long as it holds what isn't live.
//   What:   every commit GitHub doesn't have yet, whoever made it and even if a later one undoes it: no private file,
//           nothing that looks like a key, and nothing marked Keep-Private. GitHub itself is asked what it has.
//
// Work that must not be public yet, such as the fix for a security hole, goes on a branch called private/<name>. That is
// the rule: no push takes such a branch, or its commits or lines under another name. Keep-Private: at the start of a line
// in a commit message is the backup, for a commit that is already somewhere else. Only Bryan decides that a marked commit
// may be public. After Bryan has said so, and never before, a commit on top of it says "May-Publish: <its id>".
//
// claude/release-<commit> is kept for a release that is tested on GitHub. No release does that yet, so none may go.
//
// What it can't see is listed in docs/push-check.md.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { SECRET_PATTERNS } from "../packages/protocol/src/secrets.ts";

const NONE = /^0+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const short = (sha) => sha.slice(0, 8);
const lines = (text) => text.split("\n").filter(Boolean);

/** Practice Lab's address on GitHub, however git spells it. @param {string} url */
export const isOurs = (url) =>
  /^(?:https:\/\/(?:[^/@\s]+@)?github\.com\/|(?:ssh:\/\/)?git@github\.com[:/])bgoonz\/MusicLab(?:\.git)?\/?$/i.test(
    url,
  );

/** A cloud session reaches GitHub through a go-between on its own machine. @param {string} url */
export const isCloudAddress = (url) =>
  isOurs(url) ||
  /^https?:\/\/(?:[^/@\s]+@)?(?:127\.0\.0\.1|localhost)(?::\d+)?\/(?:[^\s?#]*\/)?bgoonz\/MusicLab(?:\.git)?\/?$/i.test(
    url,
  );

/** The variable alone proves nothing: Claude's cloud machines run Linux, so on a Mac or a PC it is ignored. */
export const isCloud = (env, platform) =>
  env.CLAUDE_CODE_REMOTE === "true" && platform === "linux";

const PRIVATE_FOLDERS = new Set(
  ".local .tool-edits .secrets secrets scratch .aws .ssh .gnupg .wrangler".split(
    " ",
  ),
);
/** Private by its name or its folder, in any spelling of capitals: secrets files, and notes that stay on this computer. */
export function isPrivatePath(path) {
  const parts = path.toLowerCase().split("/");
  const name = parts.at(-1) ?? "";
  const folders = parts.slice(0, -1);
  const code = /\.(?:[cm]?[jt]sx?|py|css|html)$/.test(name);
  const example = /\.(?:example|sample)$/.test(name);
  return (
    folders.some(
      (p, i) =>
        PRIVATE_FOLDERS.has(p) ||
        /^\.(?:env|dev\.vars)/.test(p) ||
        (p === "docs" && folders[i + 1] === "notes"),
    ) ||
    (!example && /^\.(?:env|dev\.vars)/.test(name)) ||
    /\.env$/.test(name) ||
    (!example && !code && /\.env\./.test(name)) ||
    /^env\.(?:local|prod|production|dev|development|staging|test|backup|bak)$/.test(
      name,
    ) ||
    (!code && /^\.?secrets?(?:$|[ ._-])/.test(name)) ||
    (!code && /credentials?(?:$|[ ._-])/.test(name) && !/\.md$/.test(name)) ||
    /\.(?:pem|p8|p12|pfx|key|jks|keystore|asc|gpg)$/.test(name) ||
    /(?:service-?account|adminsdk).*\.json/.test(name) ||
    /^id_(?:rsa|dsa|ecdsa|ed25519)/.test(name) ||
    /^\.(?:npmrc|netrc|pgpass|htpasswd)$/.test(name) ||
    (name === "settings.local.json" && folders.at(-1) === ".claude")
  );
}

/** Start of a key: not in the middle of a word, though an underscore before it is fine. */
const START = "(?<![A-Za-z0-9])";
const KEYS = [
  // The feedback form's list (packages/protocol), which wants a word's edge before each. Private key blocks: keyBlocks().
  ...SECRET_PATTERNS.filter((r) => !r.source.includes("BEGIN")).map((r) =>
    r.source.replace(/^\\b/, START),
  ),
  `${START}sk-(?:proj|svcacct|admin|None)-[A-Za-z0-9_-]{20,}`, // OpenAI
  `${START}sk-[A-Za-z0-9]{32,}`,
  `${START}whsec_[A-Za-z0-9]{16,}`, // Stripe's webhooks
  `${START}gh[ousr]_[A-Za-z0-9]{20,}`,
  `${START}glpat-[A-Za-z0-9_-]{20,}`, // GitLab
  `${START}ASIA[0-9A-Z]{16}(?![0-9A-Za-z])`, // AWS, for a while
  `${START}AIza[A-Za-z0-9_-]{30,}`, // Google: key, app secret, access, refresh
  `${START}GOCSPX-[A-Za-z0-9_-]{20,}`,
  `${START}ya29\\.[A-Za-z0-9_-]{20,}`,
  `${START}1//0[A-Za-z0-9_-]{20,}`,
  `${START}cf[a-z]{2}_[A-Za-z0-9_-]{30,}`, // Cloudflare
  `${START}a[ks]-(?=[A-Za-z]{0,80}[0-9])[A-Za-z0-9]{20,}`, // Modal
  `${START}a[ks]-(?=[a-z]{1,21}[A-Z])[A-Za-z]{22}(?![A-Za-z])`,
  `${START}hf_[A-Za-z0-9]{30,}`,
  `${START}npm_[A-Za-z0-9]{30,}`,
  `${START}re_[A-Za-z0-9]{8}_[A-Za-z0-9]{12,}`, // Resend
  `${START}SG\\.[A-Za-z0-9_-]{16,}\\.[A-Za-z0-9_-]{16,}`, // SendGrid
  `${START}xapp-[A-Za-z0-9-]{16,}`, // Slack
  `hooks\\.slack\\.com/services/[A-Za-z0-9/]{16,}`,
  // NAME_SECRET=value, and "apiKey": "value": a value with letters and figures in it, long enough to be one.
  `(?:SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|ACCESS_KEY|PRIVATE_KEY|secret_access_key)[A-Z0-9_]{0,40}["']?[ \\t]*[:=][ \\t]*["'\`]?(?=[A-Za-z+/_=-]{0,200}[0-9])(?=[0-9+/_=-]{0,200}[A-Za-z])[A-Za-z0-9+/_=-]{16,}`,
  `(?:SECRET|TOKEN|PASSWORD|PASSWD|KEY)[ \\t]*=[ \\t]*["'\`]?[A-Za-z]{32,}`,
  `(?:[sS]ecret|[tT]oken|[pP]assword|[aA]pi_?[kK]ey)["']?[ \\t]*[:=][ \\t]*["'\`](?=[A-Za-z+/_=-]{0,200}[0-9])(?=[0-9+/_=-]{0,200}[A-Za-z])[A-Za-z0-9+/_=-]{24,}["'\`]`,
].map((source) => new RegExp(source, "g"));

/** Any name that ends in key, secret, token or password, in any spelling, with a long value after it. */
const NAMED =
  /(?:key|secret|token|password|passwd|pwd)["'\]]{0,2}[ \t]{0,20}(?:=>|[:=,])[ \t]{0,20}["'`]?([A-Za-z0-9+/_=.~-]{16,})/gi;
const BEARER = /\bbearer[ \t]{1,20}([A-Za-z0-9+/_=.~-]{20,})/gi;
/** postgres://name:password@host */
const IN_ADDRESS = /:\/\/[^\s:/@"'`]{0,80}:([^\s@/"'`]{6,200})@/g;

/**
 * A name for a thing, under plain "key" (key="MusicXMLPart1Voice2"): nothing but words, notes and small numbers. Only for
 * "key" by itself: under apiKey or NAME_KEY such a value still counts.
 * @param {RegExpMatchArray} m a match of NAMED
 */
const isPlainName = (m) =>
  m[0].startsWith("key") &&
  !/[A-Za-z0-9_-]/.test(m.input?.[(m.index ?? 0) - 1] ?? "") &&
  !/[A-Za-z0-9]/.test(
    (m[1] ?? "").replace(
      /[A-Z]{0,5}[a-z]{3,}[0-9]{0,2}|(?<![A-Za-z0-9])(?:[A-G][0-9]|[0-9]{1,2})(?![A-Za-z0-9])/g,
      "",
    ),
  );

/** Letters and figures mixed the way a key mixes them, unlike a name such as "practice-lab-tools-v1". */
function looksRandom(value) {
  const flips = (value.match(/[A-Za-z](?=[0-9])|[0-9](?=[A-Za-z])/g) ?? [])
    .length;
  const cases = (value.match(/[a-z](?=[A-Z])|[A-Z](?=[a-z])/g) ?? []).length;
  return flips >= 3 || (flips >= 1 && cases >= 5);
}

/**
 * Private key blocks (PEM, SSH, PGP), each with the start of its body: two keys share their first line, and one must not
 * excuse the other. A first line with no body, as in a test, is "bare", and is excused only in the file main has it in.
 */
function keyBlocks(text) {
  const found = [];
  for (const m of text.matchAll(
    /-{4,5} ?BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)? ?-{4,5}/g,
  )) {
    const from = m.index + m[0].length;
    const body = (
      text
        .slice(from, from + 1500)
        .split(/-{4,5} ?END/)[0]
        ?.replace(
          /(?:Proc-Type|DEK-Info|Version|Comment|Hash|Charset|MessageID|Subject): ?[^\n\\]*/gi,
          "",
        )
        .replace(/\\+[nrt]|[\s"'`,;\\]/g, "") ?? ""
    ).match(/^[A-Za-z0-9+/=]*/)?.[0];
    found.push(
      body && body.length >= 24 ? `${m[0]} ${body}` : `${BARE}${m[0]}`,
    );
  }
  return found;
}
const BARE = "bare ";

/** Everything in a text that looks like a key; a text in two-byte letters is read as well. @param {string} text */
export const keysIn = (text) =>
  (text.includes("\0") ? [text, text.replaceAll("\0", "")] : [text]).flatMap(
    (t) => [
      ...KEYS.flatMap((r) => t.match(r) ?? []),
      ...[
        ...[...t.matchAll(NAMED)].filter((m) => !isPlainName(m)),
        ...t.matchAll(BEARER),
      ]
        .map((m) => m[1] ?? "")
        .filter(looksRandom),
      ...[...t.matchAll(IN_ADDRESS)]
        .map((m) => m[1] ?? "")
        .filter((p) => /[0-9]/.test(p) && !/[$<>{}*]/.test(p)),
      ...keyBlocks(t),
    ],
  );

/** Whether a commit message marks it private: the words starting any line, however they are written. */
export const isMarked = (message) =>
  /^[\s>*_#•–—-]*keep[\s_-]*private\b/im.test(message);

/** Git, seeing the history as GitHub will: no `git replace` or graft stand-ins. A git that fails stops the push. */
const quiet = (args, input) =>
  spawnSync("git", args, {
    input,
    maxBuffer: 1024 ** 3,
    timeout: 120_000,
    env: {
      ...process.env,
      GIT_NO_REPLACE_OBJECTS: "1",
      GIT_GRAFT_FILE: "/dev/null",
      GIT_TERMINAL_PROMPT: "0",
    },
  });
const run = (args, input) => {
  const r = quiet(args, input);
  if (r.status !== 0)
    throw Error(
      `git ${args[0]} failed: ${r.error?.message ?? r.stderr.toString().trim().split("\n")[0]}`,
    );
  return r.stdout;
};
const git = (...args) => run(args).toString().trim();
const has = (sha) =>
  COMMIT.test(sha) && quiet(["cat-file", "-e", `${sha}^{commit}`]).status === 0;
/** @param {string} a @param {string} b whether b holds a */
const isAncestor = (a, b) => {
  const { status } = quiet(["merge-base", "--is-ancestor", a, b]);
  if (status !== 0 && status !== 1)
    throw Error(`git can't compare ${short(a)} and ${short(b)}`);
  return status === 0;
};

/** The text of git objects, a few at a time. @param {string[]} ids */
function* contents(ids) {
  if (!ids.length) return;
  const sizes = lines(
    run(
      ["cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)"],
      ids.join("\n") + "\n",
    ).toString(),
  )
    .map((l) => l.split(" "))
    .filter(([, type]) => type === "blob" || type === "commit");
  while (sizes.length) {
    const some = [];
    for (let bytes = 0; sizes.length && (bytes === 0 || bytes < 64e6); ) {
      const next = sizes.shift();
      if (!next) break;
      some.push(next);
      bytes += Number(next[2]) + 1;
    }
    const out = run(
      ["cat-file", "--batch"],
      some.map(([id]) => id).join("\n") + "\n",
    );
    let at = 0;
    for (const [id, type, size] of some) {
      at = out.indexOf(10, at) + 1;
      yield {
        id: id ?? "",
        type,
        text: out.toString("latin1", at, at + Number(size)),
      };
      at += Number(size) + 1;
    }
  }
}

/**
 * What GitHub's main already shows: its files, and the made-up keys in our own tests. Lines it shows aren't private, so
 * they come off `held`.
 * @param {string} main @param {Set<string>} held
 */
function alreadyPublic(main, held) {
  const entries = git("ls-tree", "-r", "-z", main)
    .split("\0")
    .filter(Boolean)
    .map((e) => ({
      id: e.split(/[ \t]/, 3)[2] ?? "",
      path: e.slice(e.indexOf("\t") + 1),
    }));
  const paths = Map.groupBy(entries, (e) => e.id);
  const keys = new Set();
  const inFile = (path, key) => `${path}\0${key}`;
  for (const { id, text } of contents([...paths.keys()])) {
    for (const k of keysIn(text))
      if (!k.startsWith(BARE)) keys.add(k);
      else
        for (const { path } of paths.get(id) ?? []) keys.add(inFile(path, k));
    if (held.size)
      for (const line of text.split("\n")) held.delete(line.trim());
  }
  return {
    has: (key, path = "") =>
      keys.has(key.startsWith(BARE) ? inFile(path, key) : key),
    files: new Set(entries.map((e) => e.path)),
    ids: new Set(paths.keys()),
  };
}

/**
 * What main had already when a private commit was made: the files where that commit's own history last met main, never
 * where a later commit or another branch did. Work on a private/ branch often repeats a line of the main it was made on;
 * that line is main's, not private. What main got only later may be a copy of the private work, so it isn't in here.
 * @param {string} main @param {Map<string, string>} found the lines worth looking for @param {Set<string>} known files without any
 */
function mainBefore(main, found, known) {
  /** @type {Map<string, string[]>} a file's contents → the lines of `found` in it */
  const linesIn = new Map([...known].map((id) => [id, []]));
  /** @type {Map<string, { files: Set<string>, lines: Set<string> }>} */
  const trees = new Map();
  const at = (base) => {
    const seen = trees.get(base);
    if (seen) return seen;
    const files = new Set(
      git("ls-tree", "-r", "-z", base)
        .split("\0")
        .filter((e) => /^\d+ blob /.test(e))
        .map((e) => e.split(/[ \t]/, 3)[2] ?? ""),
    );
    if (found.size)
      for (const { id, text } of contents(
        [...files].filter((f) => !linesIn.has(f)),
      ))
        linesIn.set(
          id,
          text
            .split("\n")
            .map((l) => l.trim())
            .filter((l) => found.has(l)),
        );
    const tree = {
      files,
      lines: new Set([...files].flatMap((f) => linesIn.get(f) ?? [])),
    };
    trees.set(base, tree);
    return tree;
  };
  /** @param {string} sha */
  return (sha) => {
    const { status, stdout } = quiet(["merge-base", "--all", sha, main]);
    // 1: no common history.
    if (status !== 0 && status !== 1)
      throw Error(`git can't compare ${short(sha)} and ${short(main)}`);
    // A rebase puts old work on a newer main, which may have a copy of it by then. The commit keeps the date it was first
    // made, so go back to what main had on that date.
    const made = git("log", "-1", "--format=%at", sha);
    return lines(stdout.toString())
      .map((b) =>
        git("rev-list", "-1", "--first-parent", `--min-age=${made}`, b),
      )
      .filter(Boolean)
      .map(at);
  };
}

/** The lines a commit adds that say something: four letters or figures at least. @param {string} sha @param {boolean} whole */
function linesOf(sha, whole) {
  const merge = git("log", "-1", "--format=%P", sha).includes(" ");
  // A merge on a private branch adds only what it wrote itself; what it brought in, main has.
  const own = merge && !whole;
  const args = [
    "-p",
    "-U0",
    "--root",
    "--no-commit-id",
    "--no-ext-diff",
    "--no-textconv",
  ];
  const diff = run([
    "diff-tree",
    ...args,
    ...(own ? ["--cc", sha] : merge ? [`${sha}^1`, sha] : [sha]),
  ]).toString("latin1");
  let inside = false;
  return diff.split("\n").flatMap((l) => {
    if (l.startsWith("diff --")) inside = false;
    if (l.startsWith("@@")) inside = true;
    const text =
      inside && l.startsWith(own ? "++" : "+")
        ? l.slice(own ? 2 : 1).trim()
        : "";
    return /(?:[A-Za-z0-9].*){4}/.test(text) ? [text] : [];
  });
}

/** This repository's shared folder. Not sharedDir(): its PRACTICE_LAB_SHARED_DIR would let a push name its own records. */
function sharedFile(name) {
  const common = git("rev-parse", "--git-common-dir");
  return join(
    isAbsolute(common) ? common : join(process.cwd(), common),
    "practice-lab",
    name,
  );
}

/** A file's text, or null when there is no such file. Any other trouble throws, which stops the push. */
function textOf(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT")
      return null;
    throw error;
  }
}

const PENDING = "land-pending.json";

/** Why this commit holds landed work that isn't live yet, or undefined. @param {string} sha @param {string} name */
function notLive(sha, name) {
  const text = textOf(sharedFile(PENDING));
  if (text !== null) {
    let record;
    try {
      record = JSON.parse(text);
    } catch {
      record = undefined;
    }
    do {
      if (
        !COMMIT.test(record?.commit) ||
        !Array.isArray(record.parts) ||
        !has(record.commit)
      )
        return `The record of what still has to go live can't be read (land-pending.json), so ${name} may hold work that isn't live. Land again to finish the release.`;
      if (isAncestor(record.commit, sha))
        return `${name} holds work that isn't live yet (${record.what}: ${record.parts.join(", ")}). Wait for the release to finish; if it stopped, land again to finish it.`;
      // That landing stopped before main moved: what was waiting before it still counts.
      record = record.before;
    } while (record !== undefined && record !== null);
  }
}

/** Why main doesn't end in a landing, or undefined. @param {string} sha */
function notLanded(sha) {
  // The landing's own commit, under the rollback rows a release writes on top.
  let tip = sha;
  for (;;) {
    const subject = git("log", "-1", "--format=%s", tip);
    const parents = git("log", "-1", "--format=%P", tip)
      .split(" ")
      .filter(Boolean);
    const parent = parents[0];
    if (
      !subject.startsWith("Rollback row: ") ||
      parents.length !== 1 ||
      !parent
    )
      break;
    if (git("diff", "--name-only", parent, tip) !== "docs/rollback.md") break;
    tip = parent;
  }
  const landed = lines(textOf(sharedFile("land.jsonl")) ?? "").some((line) => {
    try {
      const r = JSON.parse(line);
      // "row-failed" is live too: only its line in docs/rollback.md is missing.
      return (
        r.commit === tip && ["live", "landed", "row-failed"].includes(r.result)
      );
    } catch {
      return false;
    }
  });
  if (!landed)
    return `main ends in commit ${short(tip)}, which this computer's landing log doesn't have as landed and live. If a landing is still going, wait for it. Otherwise land the work (npm run land).`;
}

/** Commits GitHub doesn't have, oldest first, with their messages. @param {string[]} range */
const commitsIn = (range) =>
  run([
    "log",
    "--topo-order",
    "--reverse",
    "--format=%H%x00%B%x00%x01",
    ...range,
  ])
    .toString()
    .split("\x01")
    .map((c) => c.replace(/^\n/, "").split("\0"))
    .filter(([sha = ""]) => COMMIT.test(sha))
    .map(([sha = "", message = ""]) => ({ sha, message }));

/** Marked commits that Bryan hasn't cleared. The clearing commit has to be built on the marked one. */
function stillPrivate(commits) {
  const clears = commits.flatMap((c) =>
    [...c.message.matchAll(/^May-Publish:[ \t]*([0-9a-f]{8,40})\b/gim)].map(
      (m) => ({
        id: (m[1] ?? "").toLowerCase(),
        by: c.sha,
      }),
    ),
  );
  return commits.filter(
    (c) =>
      isMarked(c.message) &&
      !clears.some(
        (x) =>
          c.sha.startsWith(x.id) && x.by !== c.sha && isAncestor(c.sha, x.by),
      ),
  );
}

/**
 * What is wrong with this push, in plain words; empty when it may go.
 * @param {{ url: string, refs: { sha: string, to: string, was: string }[], cloud: boolean }} push
 * @returns {string[]}
 */
export function problems({ url, refs, cloud }) {
  if (!(cloud ? isCloudAddress(url) : isOurs(url)))
    return [
      "This goes somewhere other than Practice Lab's own GitHub address (github.com/bgoonz/MusicLab). Push with: git push origin <branch>",
    ];
  const [ref, ...more] = refs;
  if (!ref) return []; // GitHub has it all
  if (more.length)
    return [
      `This would publish ${refs.length} branches at once. Push one at a time, by its full name, so each is looked at: git push origin <branch>`,
    ];
  const { sha, to, was } = ref;
  const name = to.replace(/^refs\/heads\//, "");
  if (NONE.test(sha))
    return [
      `This would delete ${name} on GitHub. Nothing is deleted from here; Bryan can do it on GitHub's own page.`,
    ];
  if (cloud && !/^refs\/heads\/claude\/./.test(to))
    return [
      `${to} isn't for a cloud session, which pushes only its own claude/... branch. Work reaches main through npm run land on the Mac.`,
    ];
  if (!/^refs\/heads\/(?:main$|claude\/.)/.test(to))
    return [
      `Only main and claude/... branches go to GitHub, not ${to}. Name the branch: git push origin claude/<name>`,
    ];
  if (keysIn(name).length)
    return [
      "The branch's name has text that looks like a key. Give it another name.",
    ];
  // Eight figures are a date; a commit's id has letters too, or is this very commit.
  const release = /^claude\/release-([0-9a-f]{7,40})$/.exec(name)?.[1];
  if (release && (/[a-f]/.test(release) || sha.startsWith(release)))
    return [
      `${name} is a name for a release being tested on GitHub, and no release is. If it's ordinary work, name the branch after the work.`,
    ];
  if (
    quiet(["rev-parse", "--verify", "--quiet", to]).stdout.toString().trim() !==
    sha
  )
    return [
      name === "main"
        ? `Only this computer's own main goes to GitHub's main, and ${short(sha)} isn't it. Land the work first (npm run land), then: git push origin main`
        : `${short(sha)} isn't this computer's ${name}. A branch goes to GitHub under its own name: git push origin <branch>`,
    ];
  if (!NONE.test(was)) {
    if (!has(was))
      return [
        `GitHub's ${name} has work this computer doesn't have. Run git fetch, merge it, and push again.`,
      ];
    if (!isAncestor(was, sha))
      return [
        `This would replace what is on GitHub's ${name} (a forced push), and lose commits there. Merge GitHub's ${name} first, or push under a new name.`,
      ];
  }

  // GitHub's own answer, not this computer's memory of it, which can be old or changed by hand.
  const live = lines(git("ls-remote", "--heads", url)).map((l) =>
    l.split("\t"),
  );
  const liveMain = live.find(([, r]) => r === "refs/heads/main")?.[0] ?? "";
  if (!has(liveMain))
    return [
      "GitHub's main has work this computer hasn't fetched. Run git fetch, then push again.",
    ];
  const not = ["--not", ...live.map(([id = ""]) => id).filter(has)];
  const fresh = [sha, ...not];
  const commits = commitsIn(fresh);
  if (!commits.length) return [];
  const why =
    notLive(sha, name) ?? (name === "main" ? notLanded(sha) : undefined);
  if (why) return [why];

  /** @type {string[]} */
  const wrong = [];

  const here = new Set(commits.map((c) => c.sha));
  // What must stay: marked commits, wherever they are, and private/ branches, but for what is live from them. That is what
  // main holds, unless something still waits to go live. When main itself is pushed, notLive has just said it's all live.
  const secret = git(
    "for-each-ref",
    "--format=%(objectname)",
    "refs/heads/private/",
  );
  const isLive =
    name === "main" || textOf(sharedFile(PENDING)) === null
      ? quiet([
          "rev-parse",
          "--verify",
          "--quiet",
          "refs/heads/main",
        ]).stdout.toString()
      : "";
  const stays = new Map([
    ...(secret
      ? commitsIn([...lines(secret), ...not, ...lines(isLive)])
      : []
    ).map(
      (c) =>
        /** @type {const} */ ([
          c.sha,
          { ...c, why: "is on a private/ branch" },
        ]),
    ),
    // What this push holds is cleared only by a commit in this push, not by one on another branch.
    ...[
      ...stillPrivate(commitsIn(["--all", ...not])).filter(
        (c) => !here.has(c.sha),
      ),
      ...stillPrivate(commits),
    ].map(
      (c) =>
        /** @type {const} */ ([c.sha, { ...c, why: "is marked Keep-Private" }]),
    ),
  ]);
  /** @type {Map<string, string[]>} commit → the lines it adds */
  const adds = new Map();
  for (const c of stays.values())
    adds.set(c.sha, linesOf(c.sha, isMarked(c.message)));
  /** Every line that some commit must keep. */
  const held = new Set([...adds.values()].flat());

  const pub = alreadyPublic(liveMain, held);
  // Names: each commit against each of its parents, so a merge's own changes count too.
  const names = new Map();
  let commit = "";
  for (const part of run([
    "log",
    "-m",
    "--root",
    "--no-renames",
    "--name-only",
    "--diff-filter=ACMT",
    "-z",
    "--format=%x01%H",
    ...fresh,
  ])
    .toString()
    .split("\0")) {
    const text = part.replace(/^\n/, "");
    if (text.startsWith("\x01")) commit = text.slice(1).trim();
    else if (text && !pub.files.has(text)) names.set(text, commit);
  }
  for (const [file, at] of names) {
    if (keysIn(file).length)
      wrong.push(
        `Commit ${short(at)} adds a file whose name looks like a key (not shown here). Tell Bryan, who replaces the key if it's real.`,
      );
    else if (isPrivatePath(file))
      wrong.push(
        `Commit ${short(at)} adds ${file}, which stays private. Deleting it later isn't enough: the history keeps it. Don't push this branch; bring the other changes over to a fresh one.`,
      );
  }

  // Contents: every new file version and commit message, not only what the last commit leaves.
  const where = new Map(
    lines(git("rev-list", "--objects", ...fresh)).map((l) => [
      l.split(" ", 1)[0] ?? "",
      l.slice(l.indexOf(" ") + 1),
    ]),
  );
  /** @type {Map<string, string>} held line → a file of this push that has it */
  const found = new Map();
  for (const { id, type, text } of contents([...where.keys()])) {
    const path = where.get(id) ?? "";
    if (keysIn(text).some((k) => !pub.has(k, type === "blob" ? path : "")))
      wrong.push(
        `${type === "commit" ? `Commit ${short(id)}'s message or author` : keysIn(path).length ? "A file" : path} has text that looks like a key (not shown here), in the last version or an earlier one. ` +
          "If it's real, tell Bryan, who replaces the key; then bring the work over to a fresh branch without it. If it's made up for a test, write it in two joined pieces, also on a fresh branch.",
      );
    if (held.size && type === "blob")
      for (const line of text.split("\n"))
        if (held.has(line.trim())) found.set(line.trim(), path);
  }

  // Commits that must stay, and any other commit holding their files or lines, as a squash or a copy does.
  // What main had before one of them is main's own for that one alone: a line stays as long as any commit adds it that main
  // didn't have it before. A mark holds everything, and so does all of it while main waits to go live.
  const [ourMain = ""] = lines(isLive);
  const before = ourMain ? mainBefore(ourMain, found, pub.ids) : () => [];
  const ask = "Only Bryan decides when it may be public. Stop and tell Bryan.";
  for (const { sha: id, message, why } of stays.values()) {
    const which = `commit ${short(id)}, which ${why} (${message.split("\n")[0]})`;
    if (here.has(id)) {
      wrong.push(`This holds ${which}. ${ask}`);
      continue;
    }
    const text = (adds.get(id) ?? []).filter((l) => found.has(l));
    // Whole files as well, for one with no lines, such as a sound. Git writes a merge's with a colon, a mode and an id for
    // each parent, before the file's own.
    const files = lines(
      git(
        "diff-tree",
        "-r",
        isMarked(message) ? "-m" : "-c",
        "--root",
        "--no-commit-id",
        "--diff-filter=ACMT",
        id,
      ),
    ).flatMap((l) => {
      const parents = /^(:+)[0-9]/.exec(l)?.[1]?.length;
      const file = parents ? (l.split(" ")[2 * parents + 1] ?? "") : "";
      return where.has(file) ? [file] : [];
    });
    if (!text.length && !files.length) continue;
    const had = isMarked(message) ? [] : before(id);
    const line = text.find((l) => !had.some((t) => t.lines.has(l)));
    if (
      line !== undefined ||
      files.some((f) => !had.some((t) => t.files.has(f)))
    )
      wrong.push(
        `This holds text from ${which}${line === undefined ? "" : `, in ${found.get(line)}`}. ${ask}`,
      );
  }
  return wrong;
}

/** Runs the check on what git gives a pre-push hook. @param {string[]} args @returns {number} 0 may go, 10 refused */
export function check([, url = ""]) {
  let wrong;
  try {
    const refs = lines(readFileSync(0, "utf8")).map((line) => {
      const [, sha = "", to = "", was = ""] = line.split(" ");
      return { sha, to, was };
    });
    wrong = problems({
      url,
      refs,
      cloud: isCloud(process.env, process.platform),
    });
  } catch (error) {
    wrong = [
      `The check couldn't finish (${error instanceof Error ? error.message : error}). Try again.`,
    ];
  }
  if (!wrong.length) return 0;
  console.error(
    `push stopped, nothing was published:\n${wrong.map((w) => `  - ${w}`).join("\n")}\n` +
      "Never use --no-verify or another way to get past this. If it looks wrong, tell Bryan.",
  );
  return 10;
}
