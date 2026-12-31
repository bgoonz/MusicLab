// Land finished branches: the only way work goes into main (21 Dec). One landing at a time on this Mac, so
// nothing merges into main mid-release and main never holds work that isn't live.
//   npm run land -- <parts|none> "<what goes out>" [--bryan-ok "<his words>"]
//     parts: comma-separated rules,sandbox,worker,app (the order doesn't matter), or none for docs, tests
//     and tooling. Run it in your own worktree, on your branch, with everything committed.
// A landing signs up in land-queue/ in the shared folder (scripts/release/landing/land-queue.mjs) and waits for the land lock.
// Whoever takes the lock lands a merge train: its own branch and every landing signed up behind it.
// 1. Merges each branch onto main in turn ("Merge branch '<branch>': <what>", main its first parent); the
//    holder's branch moves to its own merge. A conflict only in HANDOFF.md or docs/rollback.md is resolved
//    by keeping both sides (scripts/release/landing/land-merge.mjs); any other conflict drops that branch out with `conflict`.
// 2. Refuses, per branch, parts that don't cover its change (scripts/release/deploy-parts.mjs: an SDK change ships
//    the sandbox, a generator change the Worker...) and, without --bryan-ok, a D1 migration or a Modal change.
// 3. Runs `npm run checks -- release` once, on the train's commit (skipped when it already passed there). If
//    it fails with more than one branch aboard, the holder lands alone and the others each land alone later.
// 4. Fast-forwards main in the main checkout to that commit, so main gets exactly what was tested.
// 5. Writes one rollback row and deploys the union of the parts once, through heavy.sh (deploy.mjs release).
// Work that reached main but isn't live (a landing interrupted after step 4, a failed deploy) is kept in
// land-pending.json (scripts/release/landing/land-pending.mjs): the next landing deploys it too, even with nothing of its own.
// Each waiting landing then exits with its own result. A failure before step 4 leaves main untouched. Each
// landing is logged to land.jsonl in the shared folder. A landing started by an older land.mjs never signs
// up, so no train takes it: it lands alone when it gets the lock. PL_LAND_TRAIN=0 lands alone.
// A branch that changes only docs doesn't stand in line: it lands beside a running release after the quick
// checks (scripts/release/landing/land-docs.mjs). So main can gain docs while a release is being checked. The release then
// merges that main into the commit it tested, checks that nothing but docs differs, runs only the quick checks
// on the result and moves main to it. Every move of main holds land-main.lock, from there until the release
// folder is at the commit to deploy, so a release repeats those checks once at most and deploys an exact commit.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { BROWSER, identity, readResults, STANDARD } from "./checks.mjs";
import { checkParts, PARTS, partsFor } from "./release/deploy-parts.mjs";
import { landDocs, mainLock, notDocs } from "./release/landing/land-docs.mjs";
import { mergeOnto } from "./release/landing/land-merge.mjs";
import { readPending, writePending } from "./release/landing/land-pending.mjs";
import {
  markSolo,
  readWaiters,
  register,
  takeTurn,
  unregister,
  writeOutcome,
} from "./release/landing/land-queue.mjs";
import { isAncestor, mover, run, say } from "./release/landing/land-tools.mjs";
import { holdLock, lockCommand, lockHeld } from "./machine/lockf.mjs";
import { readSources } from "./checks/release-select.mjs";
import { commonDir, git, sharedDir, topLevel } from "./machine/shared-dir.mjs";
import { samePath, shellScript, useReleaseTools } from "./machine/windows.mjs";

/**
 * Where the deploy runs: a worktree of main that holds the env files the live build needs. Branch worktrees
 * don't have them (agents never copy them; 20 Dec: page glow landed, then its deploy stopped). Set
 * PL_DEPLOY_DIR, else scratch/release in the main checkout, else ~/Developer/pl-release-main (its place until
 * 29 Dec 2026); only its files' presence is checked, never their contents. Without one, the deploy runs in the
 * branch's worktree as before.
 * @param {string} fallback the branch's worktree
 */
export function deployDir(fallback, env = process.env, home = homedir()) {
  const dirs = env.PL_DEPLOY_DIR
    ? [env.PL_DEPLOY_DIR]
    : [
        join(dirname(commonDir(fallback)), "scratch", "release"),
        join(home, "Developer", "pl-release-main"),
      ];
  return (
    dirs.find(
      (dir) =>
        existsSync(join(dir, ".env")) &&
        existsSync(join(dir, "apps/web/.env.local")),
    ) ?? fallback
  );
}

/** How long a landing waits in line for the one before it (seconds). */
const WAIT = Number(process.env.PL_LAND_MAX_WAIT) || 4 * 3600;
/** Tries when main moves under a landing (someone merged by hand): merge and check the small delta again. */
const TRIES = 3;

/**
 * The flags after `land`. Pure, for the tests.
 * @param {string[]} argv
 * @returns {{ parts: string, what: string, bryanOk?: string } | { error: string }}
 */
export function parseArgs(argv) {
  const rest = [];
  let bryanOk;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--bryan-ok") {
      bryanOk = argv[++i];
      if (!bryanOk) return { error: "--bryan-ok needs Bryan's words, quoted." };
    } else rest.push(argv[i]);
  }
  const [parts, what, ...extra] = rest;
  if (!parts || !what || extra.length)
    return {
      error:
        'Usage: npm run land -- <parts|none> "<what goes out>" [--bryan-ok "<his words>"]\n' +
        "  parts: comma-separated rules,sandbox,worker,app, or none (docs, tests, tooling).",
    };
  return { parts, what, ...(bryanOk && { bryanOk }) };
}

/**
 * Whether a commit already passed the release checks: the four standard checks and a browser run, recorded
 * by checks.mjs with today's test tools. Then landing again (after a deploy or main-checkout hiccup)
 * doesn't test it twice. @param {Record<string, any>} results @param {(c: any) => string} key
 */
export function passedRelease(results, key) {
  const ok = (/** @type {{ name: string, command: string[] }} */ c) =>
    results[c.name]?.ok === true && results[c.name]?.key === key(c);
  // The newer of the two browser runs: an older pass doesn't outweigh a later failure.
  const browser = [results[BROWSER.name], results["browser-affected"]]
    .filter(Boolean)
    .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))[0];
  return (
    STANDARD.every(ok) && browser?.ok === true && browser.key === key(BROWSER)
  );
}

/** The main checkout: the worktree with `main` checked out. @param {string} root */
export function mainCheckout(root) {
  let path = null;
  for (const line of git(root, ["worktree", "list", "--porcelain"]).split(
    "\n",
  )) {
    if (line.startsWith("worktree ")) path = line.slice(9);
    else if (line === "branch refs/heads/main") return path;
  }
  return null;
}

/**
 * Why this landing can't go ahead, or null: the named parts must cover what the change needs, and live data
 * or paid services need Bryan's words. Compares `base` (main, or the train so far) with `tip`.
 * @param {string} root @param {{ parts: string, bryanOk?: string }} args @param {string} base
 */
function landingNeeds(root, args, base, tip = "HEAD") {
  const changed = git(root, ["diff", "--name-only", "--no-renames", base, tip])
    .split("\n")
    .filter(Boolean);
  const need = partsFor(changed, readSources(root));
  const named = checkParts(args.parts, need.parts);
  if (named.error) return named.error;
  if (named.missing.length)
    return (
      `land: this change also needs ${named.missing.join(", ")} deployed, so main doesn't hold work that isn't live:\n` +
      named.missing
        .map((p) => `  ${p}: ${(need.why.get(p) ?? []).slice(0, 4).join(", ")}`)
        .join("\n") +
      `\nLand with ${need.parts.join(",")} (plus any others you named).`
    );
  if (need.needsBryan.length && !args.bryanOk)
    return (
      "land: these go live only with Bryan's OK (live data or paid services), so they stay off main until he gives it:\n  " +
      need.needsBryan.slice(0, 6).join("\n  ") +
      `\nKeep the work on its branch, or land with --bryan-ok "<his words>" once he has said yes.`
    );
  return null;
}

/**
 * @typedef {{ branch: string, parts: string, what: string, bryanOk?: string, worktree: string, head: string, pid: number, holder?: boolean, commit?: string }} Member
 * @typedef {{ result: string, message: string, commit?: string }} Result
 */

/** The parts of every landing in a train, once each, in deploy order. @param {{ parts: string }[]} members */
export function unionParts(members) {
  const all = members.flatMap((m) => checkParts(m.parts, []).parts ?? []);
  return PARTS.filter((p) => all.includes(p));
}

/**
 * A tested release with the docs that reached main during its checks: main first, the release second. Null
 * unless main gained only docs and the result differs from the tested commit only in docs.
 * @param {string} root @param {string} mainAt main when the release was built @param {string} mainNow
 * @param {string} tip the tested commit @param {{ branch: string, what: string }[]} members
 */
export function takeDocsIn(root, mainAt, mainNow, tip, members) {
  if (!isAncestor(root, mainAt, mainNow)) return null;
  if (notDocs(root, mainAt, mainNow).length) return null;
  const merged = mergeOnto(
    root,
    mainNow,
    tip,
    `Merge branch${members.length > 1 ? "es" : ""} ${members.map((m) => `'${m.branch}'`).join(", ")}: ${members.map((m) => m.what).join("; ")}`,
  );
  if (!("commit" in merged)) return null;
  return notDocs(root, tip, merged.commit).length ? null : merged.commit;
}

/** Results that end a waiting landing well. */
const GOOD = ["live", "landed", "nothing"];

/** @param {string[]} argv @param {string} cwd @returns {number} */
function main(argv, cwd) {
  const args = parseArgs(argv);
  if ("error" in args) {
    console.error(args.error);
    return 1;
  }
  const root = topLevel(cwd);
  useReleaseTools(root);
  const shared = sharedDir(cwd);
  const lock = join(shared, "land.lock");
  const holderFile = join(shared, "land-holder.json");
  let branch = "";
  try {
    branch = git(root, ["symbolic-ref", "--short", "HEAD"]);
  } catch {
    /* detached */
  }
  if (!branch || branch === "main") {
    console.error(
      "land: run it in your own worktree, on your branch (not main, not a detached HEAD).",
    );
    return 1;
  }
  if (
    process.env.PL_LAND_HELD !== "1" &&
    git(root, ["status", "--porcelain", "--untracked-files=normal"]) !== ""
  ) {
    console.error(
      "land: commit everything first (the landing tests exactly a commit).",
    );
    return 1;
  }
  const mainRoot = mainCheckout(root);
  if (!mainRoot) {
    console.error(
      "land: no checkout has main checked out; the main checkout should.",
    );
    return 1;
  }

  // In line: sign up in land-queue/ (scripts/release/landing/land-queue.mjs), then wait for the lock outside its own
  // process. The parts are checked first against today's main, so a missing part fails now, not after the wait.
  if (process.env.PL_LAND_HELD !== "1") {
    const early = landingNeeds(
      root,
      args,
      git(root, ["merge-base", "main", "HEAD"]),
    );
    if (early) {
      console.error(early);
      return 1;
    }
    const docs = landDocs(
      { root, shared, mainRoot, lock, holderFile, wait: WAIT },
      { branch, ...args },
    );
    if (docs !== null) return docs;
    if (lockHeld(lock)) {
      let holder = "another landing";
      try {
        const h = JSON.parse(readFileSync(holderFile, "utf8"));
        holder = `${h.branch} (since ${h.since.slice(11, 16)} UTC, ${h.parts})`;
      } catch {
        /* unknown holder */
      }
      say(
        `waiting for ${holder} to land. You're signed up: the next landing takes you along in its train.`,
      );
    }
    register(shared, {
      branch,
      parts: args.parts,
      what: args.what,
      ...(args.bryanOk && { bryanOk: args.bryanOk }),
      worktree: root,
      head: git(root, ["rev-parse", "HEAD"]),
      pid: process.pid,
      since: new Date().toISOString(),
    });
    try {
      const [cmd = "", ...held] = lockCommand([
        ...["-k", "-t", String(WAIT), lock],
        ...[process.execPath, import.meta.filename, ...argv],
      ]);
      const r = spawnSync(cmd, held, {
        cwd,
        stdio: "inherit",
        env: {
          ...process.env,
          PL_LAND_HELD: "1",
          PL_LAND_PID: String(process.pid),
        },
      });
      if (r.status === 75)
        console.error(`land: gave up after ${WAIT} s in line.`);
      return r.status ?? 1;
    } finally {
      unregister(shared, branch, process.pid);
    }
  }

  // Holding the lock. A train before this one may already have landed this branch: then report its result.
  const pid = Number(process.env.PL_LAND_PID) || 0;
  const { solo, done } = takeTurn(shared, branch, pid);
  if (done) {
    if (GOOD.includes(done.result)) say(done.message.replace(/^land: /, ""));
    else console.error(done.message);
    if (
      done.branchTo &&
      run(root, ["git", "merge", "--ff-only", "--quiet", done.branchTo]) !== 0
    )
      console.error(
        `land: couldn't fast-forward ${branch} to ${done.branchTo.slice(0, 8)} (it changed meanwhile); merge it yourself.`,
      );
    return GOOD.includes(done.result) ? 0 : 1;
  }
  if (git(root, ["status", "--porcelain", "--untracked-files=normal"]) !== "") {
    console.error(
      "land: commit everything first (the landing tests exactly a commit).",
    );
    return 1;
  }
  /** @type {Member} */
  const holder = {
    branch,
    parts: args.parts,
    what: args.what,
    ...(args.bryanOk && { bryanOk: args.bryanOk }),
    worktree: root,
    head: git(root, ["rev-parse", "HEAD"]),
    pid,
    holder: true,
  };
  const others =
    process.env.PL_LAND_TRAIN === "0" || solo
      ? []
      : readWaiters(shared, branch);
  return land({ cwd, root, shared, mainRoot, holderFile }, [holder, ...others]);
}

/**
 * Lands the holder's branch and every waiter it took along (a merge train): each merged onto main in turn,
 * the release checks once on the result, main moved to it, the union of the parts deployed once. A branch
 * that conflicts or is refused drops out with its own result. If the train's checks fail, the holder lands
 * alone and the others are marked to land alone too, so nothing ships that hasn't passed with it.
 * @param {{ cwd: string, root: string, shared: string, mainRoot: string, holderFile: string }} ctx
 * @param {Member[]} members the holder first
 * @returns {number}
 */
function land(ctx, members) {
  const { cwd, root, shared, mainRoot } = ctx;
  const holder = /** @type {Member} */ (members[0]);
  const names = members.map((m) => m.branch);
  const started = Date.now();
  const since = new Date().toISOString();
  /** Who holds the line, for the landings behind it. `beside`: docs may land meanwhile; tip: what it tests. */
  const writeHolder = (/** @type {string} */ testing = "") =>
    writeFileSync(
      ctx.holderFile,
      JSON.stringify({
        branch: names.join(" + "),
        parts: unionParts(members).join(",") || "none",
        since,
        host: hostname(),
        beside: true,
        ...(testing && { tip: testing }),
      }) + "\n",
    );
  writeHolder();
  /** @type {ReturnType<typeof holdLock>} */
  let mainHeld = null;
  /** Keeps docs landings from moving main; false when the lock can't be had. */
  const holdMain = () => {
    mainHeld ??= holdLock(mainLock(shared), WAIT);
    return mainHeld !== null;
  };
  const letMainGo = () => {
    mainHeld?.letGo();
    mainHeld = null;
  };
  if (members.length > 1)
    say(
      `taking ${members.length - 1} waiting landing${members.length > 2 ? "s" : ""} along: ${names.slice(1).join(", ")}.`,
    );
  /** @type {Record<string, number>} */
  const seconds = {};
  const timed = (
    /** @type {string} */ name,
    /** @type {() => number} */ step,
  ) => {
    const t = Date.now();
    const code = step();
    seconds[name] = (seconds[name] ?? 0) + Math.round((Date.now() - t) / 1000);
    return code;
  };
  /** @type {Map<Member, Result>} */
  const results = new Map();
  /** @type {Member[]} */
  let included = [];
  const train = () =>
    members.length > 1 ? { train: included.map((m) => m.branch) } : {};
  /** Writes every result: a log line each, a result file for each waiter; returns the holder's exit code. */
  const finish = () => {
    letMainGo();
    for (const m of members) {
      const r = results.get(m);
      if (!r) continue;
      // Finishing an earlier landing merges nothing: the log names that landing's commit, which goes live now.
      const commit =
        r.commit ??
        (onlyWaiting && included.includes(m) ? waiting?.commit : undefined);
      appendFileSync(
        join(shared, "land.jsonl"),
        JSON.stringify({
          at: new Date().toISOString(),
          branch: m.branch,
          parts: m.parts,
          result: r.result,
          seconds: {
            ...seconds,
            total: Math.round((Date.now() - started) / 1000),
          },
          ...(commit && { commit }),
          ...train(),
        }) + "\n",
      );
      if (!m.holder)
        writeOutcome(shared, m.branch, {
          ...r,
          pid: m.pid,
          ...(r.commit && { branchTo: r.commit }),
          train: names,
        });
    }
    const mine = results.get(holder);
    if (!mine) return 1;
    if (GOOD.includes(mine.result)) say(mine.message.replace(/^land: /, ""));
    else console.error(mine.message);
    return GOOD.includes(mine.result) ? 0 : 1;
  };
  /** @param {string} result @param {string} message @param {boolean} [withCommit] */
  const allIncluded = (result, message, withCommit = true) => {
    for (const m of included)
      results.set(m, {
        result,
        message,
        ...(withCommit && m.commit && { commit: m.commit }),
      });
    return finish();
  };

  /**
   * What has to go live once main is at `commit`: the train's parts and any still waiting, with one row.
   * @param {string} commit @returns {import("./release/landing/land-pending.mjs").Pending}
   */
  const toDeploy = (commit) => {
    const oks = included.filter((m) => m.bryanOk);
    const alone = included.length === 1;
    // Waiting work whose row was never written shares this one.
    const rowless = waiting && !waiting.row ? [waiting] : [];
    return {
      commit,
      parts: PARTS.filter((p) =>
        [...unionParts(included), ...(waiting?.parts ?? [])].includes(p),
      ),
      what: [...rowless, ...included].map((w) => w.what).join("; "),
      notes: [
        ...rowless.flatMap((w) => w.notes),
        ...oks.map(
          (m) => `Bryan${alone ? "" : ` (${m.branch})`}: ${m.bryanOk}`,
        ),
      ],
      row: false,
      ...(waiting && { before: waiting }),
    };
  };

  // The holder's worktree runs the checks: on its branch when it lands alone, detached at the train's
  // commit otherwise, and back on its branch after. pnpm installs whenever the lockfile differs.
  const worktree = mover(root);
  const { moveTo } = worktree;
  const backToBranch = () =>
    moveTo(
      ["git", "checkout", "--quiet", holder.branch],
      git(root, ["rev-parse", holder.branch]),
    );
  const mainBusy = () =>
    allIncluded(
      "main-busy",
      "land: a docs landing kept main locked; nothing landed. Land again.",
      false,
    );
  /** Main moves to `commit`, with what then has to go live on record first. @param {string} commit */
  const moveMain = (commit) => {
    writePending(shared, toDeploy(commit));
    return (
      run(mainRoot, ["git", "merge", "--ff-only", "--quiet", commit]) === 0
    );
  };

  // On main and not live, from a landing before this one: it goes out with this one.
  const waiting = readPending(shared, (c) => isAncestor(root, c, "main"));
  if (waiting)
    say(
      `main holds work that isn't live yet (${waiting.what}: ${waiting.parts.join(", ")}); this landing deploys it too.`,
    );
  let onlyWaiting = false;

  let tip = "";
  for (let attempt = 1; ; attempt++) {
    // 1. Each branch onto main in turn, "Merge branch '<branch>': <what>", main (then the train) as first
    // parent, built without touching any checkout.
    if (!holdMain()) return mainBusy();
    const mainAt = git(root, ["rev-parse", "main"]);
    tip = mainAt;
    included = [];
    results.clear();
    for (const m of members) {
      let head = "";
      try {
        head = m.holder
          ? git(root, ["rev-parse", "HEAD"])
          : git(root, ["rev-parse", `refs/heads/${m.branch}`]);
      } catch {
        /* branch gone */
      }
      // A waiter that committed since it signed up lands on its own, with what it has now.
      if (!m.holder && head !== m.head) continue;
      say(
        `merging ${m.branch} onto ${tip === mainAt ? "main" : "the train"} (${tip.slice(0, 8)}).`,
      );
      const merged = mergeOnto(
        root,
        tip,
        head,
        `Merge branch '${m.branch}': ${m.what}`,
      );
      if ("conflict" in merged) {
        results.set(m, {
          result: "conflict",
          message:
            `land: ${m.branch} and main${included.length ? ` (with ${included.map((i) => i.branch).join(", ")}, landing with it)` : ""} conflict in:\n  ` +
            merged.conflict.slice(0, 8).join("\n  ") +
            "\nMerge main into your branch yourself, resolve, commit, and land again.",
        });
        continue;
      }
      if ("nothing" in merged) {
        results.set(m, {
          result: "nothing",
          message:
            "land: main already has everything on this branch: nothing to land.",
        });
        continue;
      }
      if (merged.resolved.length)
        say(
          `${merged.resolved.join(" and ")} conflicted; kept both sides' lines (rollback rows newest first).`,
        );
      // 2. The parts cover the change, and Bryan said yes to live data or paid services.
      const refused = landingNeeds(root, m, tip, merged.commit);
      if (refused) {
        results.set(m, { result: "refused", message: refused });
        continue;
      }
      m.commit = merged.commit;
      tip = merged.commit;
      included.push(m);
    }
    if (included.length === 0) {
      // Landing again after an interruption or a failed deploy: nothing to merge, but main still has to go live.
      included = members.filter((m) => results.get(m)?.result === "nothing");
      if (!waiting || included.length === 0) return finish();
      onlyWaiting = true;
      break;
    }
    writeHolder(tip);
    letMainGo();

    if (
      holder.commit &&
      included.includes(holder) &&
      worktree.at() !== holder.commit &&
      !moveTo(
        ["git", "merge", "--ff-only", "--quiet", holder.commit],
        holder.commit,
      )
    ) {
      results.set(holder, {
        result: "merge",
        message: "land: couldn't move the branch to the landing commit.",
      });
      return finish();
    }

    // 3. The release checks once, on the commit main will be, unless they already passed on it.
    const changed = git(root, [
      "diff",
      "--name-only",
      "--no-renames",
      mainAt,
      tip,
    ])
      .split("\n")
      .filter(Boolean);
    const recorded = readResults(sharedDir(cwd, "checks"), tip);
    if (passedRelease(recorded, (c) => identity(root, c))) {
      say(
        `the release checks already passed on ${tip.slice(0, 8)}; not running them again.`,
      );
    } else {
      const detach = worktree.at() !== tip;
      if (
        detach &&
        !moveTo(["git", "checkout", "--quiet", "--detach", tip], tip)
      ) {
        backToBranch();
        return allIncluded(
          "install",
          "land: couldn't check out the train's commit (or pnpm install failed there); main is untouched. Land again.",
          false,
        );
      }
      say(
        `release checks on ${tip.slice(0, 8)} (${changed.length} files main gains${included.length > 1 ? `, ${included.length} branches` : ""}).`,
      );
      const code = timed("checks", () =>
        run(root, [
          process.execPath,
          join(root, "scripts/checks.mjs"),
          "release",
        ]),
      );
      if (detach) backToBranch();
      if (code !== 0) {
        if (included.length > 1) {
          // Fall back to one at a time: the holder now, each of the others alone when its turn comes.
          for (const m of included) if (!m.holder) markSolo(shared, m.branch);
          appendFileSync(
            join(shared, "land.jsonl"),
            JSON.stringify({
              at: new Date().toISOString(),
              branch: holder.branch,
              parts: unionParts(included).join(",") || "none",
              result: "train-failed",
              seconds: {
                ...seconds,
                total: Math.round((Date.now() - started) / 1000),
              },
              commit: tip,
              train: included.map((m) => m.branch),
            }) + "\n",
          );
          say(
            `the release checks failed on the train of ${included.length}; landing each alone instead ` +
              (included.includes(holder)
                ? `(${holder.branch} now).`
                : "(when its turn comes)."),
          );
          const holderIn = included.includes(holder);
          included = [];
          const code2 = finish(); // the ones that dropped out (conflict, refused) still get their results
          if (!holderIn) return code2;
          const { commit: _, ...alone } = holder;
          return land(ctx, [alone]);
        }
        return allIncluded(
          "checks-failed",
          "land: the release checks failed; main is untouched. Fix it on your branch and land again " +
            "(a test listed as failing alone is a real failure; see docs/gotchas/testing.md).",
        );
      }
    }

    // 4. Main moves to exactly that commit.
    if (!holdMain()) return mainBusy();
    if (git(mainRoot, ["symbolic-ref", "--short", "HEAD"]) !== "main")
      return allIncluded(
        "main-checkout",
        `land: the main checkout (${mainRoot}) isn't on main; nothing landed.`,
        false,
      );
    const wouldNotMove = () =>
      allIncluded(
        "main-checkout",
        `land: the checks passed on ${tip.slice(0, 8)}, but the main checkout (${mainRoot}) wouldn't fast-forward ` +
          "(uncommitted files there?). Nothing landed; once it's clear, land again: the checks won't run twice.",
      );
    const mainBefore = git(mainRoot, ["rev-parse", "HEAD"]);
    if (isAncestor(mainRoot, mainBefore, tip)) {
      if (moveMain(tip)) break;
      return wouldNotMove();
    }
    // Docs landed beside this release: take them in, and the quick checks are enough. If anything else
    // differs, or they fail, the train is built and tested again below. Main stays locked meanwhile, so this
    // happens once.
    const withDocs = takeDocsIn(root, mainAt, mainBefore, tip, included);
    if (withDocs) {
      say(
        `docs landed on main during the checks; quick checks on ${withDocs.slice(0, 8)}, this release with them.`,
      );
      const alone = included.length === 1 && included[0] === holder;
      const moved = moveTo(
        alone
          ? ["git", "merge", "--ff-only", "--quiet", withDocs]
          : ["git", "checkout", "--quiet", "--detach", withDocs],
        withDocs,
      );
      const code = moved
        ? timed("checks", () =>
            run(root, [
              process.execPath,
              join(root, "scripts/checks.mjs"),
              "standard",
            ]),
          )
        : 1;
      if (!alone) backToBranch();
      if (code === 0) {
        tip = withDocs;
        // The log must name the commit main ends in: the last branch aboard was at `tip` before, so it takes this one.
        const last = included.at(-1);
        if (last) last.commit = withDocs;
        if (moveMain(tip)) break;
        return wouldNotMove();
      }
    }
    letMainGo();
    // Someone put work on main outside the line: merge it and check the small difference again.
    if (attempt >= TRIES)
      return allIncluded(
        "main-moved",
        `land: main kept moving under the landing (${TRIES} tries); nothing landed. Land again.`,
        false,
      );
    say("main moved during the checks; merging it and checking again.");
  }
  if (!onlyWaiting) say(`main is now ${tip.slice(0, 8)}.`);

  // 5. Main stays locked until the release folder is at the commit to deploy.
  // Live: one rollback row and one deploy for the whole train.
  const pending = onlyWaiting && waiting ? waiting : toDeploy(tip);
  const { parts, what, notes } = pending;
  if (parts.length === 0)
    return allIncluded("landed", "land: landed; nothing to deploy (none).");
  if (
    !pending.row &&
    timed("deploy", () =>
      run(mainRoot, [
        process.execPath,
        "scripts/deploy.mjs",
        "row",
        parts.join(","),
        what,
        ...(notes.length ? ["--notes", notes.join("; ")] : []),
      ]),
    ) !== 0
  )
    return allIncluded(
      "row-failed",
      `land: landed on main as ${tip.slice(0, 8)}, but the rollback row failed; nothing deployed. ` +
        `Land again to finish it, or write the row in the main checkout and deploy ${parts.join(",")} from main (docs/rules.md, Deploying).`,
    );
  writePending(shared, { ...pending, row: true });
  // A branch whose work is on main under other commits can't follow main, and has nothing of its own to deploy.
  const follows = !onlyWaiting || isAncestor(root, "HEAD", "main");
  if (
    included.includes(holder) &&
    follows &&
    run(root, ["git", "merge", "--ff-only", "--quiet", "main"]) !== 0
  )
    return allIncluded(
      "row-failed",
      `land: on main as ${tip.slice(0, 8)}, but ${holder.branch} couldn't follow main's rollback row; nothing deployed. Land again.`,
    );
  const live = git(mainRoot, ["rev-parse", "HEAD"]);
  // The release folder may be the main checkout itself (a computer whose main checkout is on another branch):
  // it is at the landing's commit already, and detaching it would leave no checkout on main.
  const where = deployDir(root);
  if (
    !samePath(where, root) &&
    ((!samePath(where, mainRoot) &&
      run(where, ["git", "checkout", "--quiet", "--detach", live]) !== 0) ||
      run(where, ["pnpm", "install", "--frozen-lockfile", "--silent"]) !== 0)
  )
    return allIncluded(
      "deploy-failed",
      `land: on main as ${tip.slice(0, 8)} but ${where} couldn't be moved to it; nothing deployed. ` +
        `Land again, or deploy from main by hand (node scripts/deploy.mjs release ${parts.join(",")}).`,
    );
  // Docs may land during the deploy, unless it builds in the main checkout, which they would change.
  if (!samePath(where, mainRoot)) letMainGo();
  const deployed = timed("deploy", () =>
    run(where, [
      ...shellScript(join(where, "scripts/heavy.sh")),
      process.execPath,
      "scripts/deploy.mjs",
      "release",
      parts.join(","),
      "--who",
      `land ${included.map((m) => m.branch).join(" + ")}`,
    ]),
  );
  if (deployed !== 0)
    return allIncluded(
      "deploy-failed",
      `land: on main as ${tip.slice(0, 8)} but the deploy of ${parts.join(",")} failed. Main is ahead of live: ` +
        `fix forward and land the fix, or land again (it deploys what isn't live), or deploy from main (node scripts/deploy.mjs release ${parts.join(",")}).`,
    );
  writePending(shared, null);
  return allIncluded(
    "live",
    `land: landed and live: ${parts.join(", ")} from ${live.slice(0, 8)}` +
      (included.length > 1
        ? `, with ${included.map((m) => m.branch).join(", ")}.`
        : "."),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2), process.cwd()));
