// Land a finished branch: the only way work goes into main (21 Dec). One landing at a time on this Mac, so
// nothing merges into main mid-release, nothing is tested twice, and main never holds work that isn't live.
//   npm run land -- <parts|none> "<what goes out>" [--bryan-ok "<his words>"]
//     parts: comma-separated rules,sandbox,worker,app (the order doesn't matter), or none for docs, tests
//     and tooling. Run it in your own worktree, on your branch, with everything committed.
// What it does, holding the land lock (others wait in line; it says who holds it):
// 1. Merges your branch onto main ("Merge branch '<branch>': <what>", main its first parent); your branch
//    moves to that commit. A conflict stops it: merge main into your branch yourself, resolve, land again.
// 2. Refuses parts that don't cover the change (scripts/deploy-parts.mjs: an SDK change ships the sandbox,
//    a generator change the Worker...) and, without --bryan-ok, a D1 migration or a Modal service change.
// 3. Runs `npm run checks -- release` on that exact commit (skipped when it already passed there).
// 4. Fast-forwards main in the main checkout to that commit, so main gets exactly what was tested.
// 5. Writes the rollback row and deploys the parts through heavy.sh (scripts/deploy.mjs release).
// A failure before step 4 leaves main untouched. Each landing is logged to land.jsonl in the shared folder.
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BROWSER, identity, readResults, STANDARD } from "./checks.mjs";
import { checkParts, partsFor } from "./deploy-parts.mjs";
import { readSources } from "./release-select.mjs";
import { git, sharedDir, topLevel } from "./shared-dir.mjs";

/**
 * Where the deploy runs: a worktree of main that holds the env files the live build needs. Branch worktrees
 * don't have them (agents never copy them; 20 Dec: page glow landed, then its deploy stopped). Set
 * PL_DEPLOY_DIR, else ~/Developer/pl-release-main; only its files' presence is checked, never their contents.
 * Without one, the deploy runs in the branch's worktree as before.
 * @param {string} fallback
 */
export function deployDir(fallback, env = process.env) {
  const dir =
    env.PL_DEPLOY_DIR || join(homedir(), "Developer", "pl-release-main");
  return existsSync(join(dir, ".env")) &&
    existsSync(join(dir, "apps/web/.env.local"))
    ? dir
    : fallback;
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
  const browser =
    ok(BROWSER) ||
    (results["browser-affected"]?.ok === true &&
      results["browser-affected"]?.key === key(BROWSER));
  return STANDARD.every(ok) && browser;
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

const say = (/** @type {string} */ text) => console.log(`\nland: ${text}`);

/** @param {string} root @param {string} a @param {string} b */
function isAncestor(root, a, b) {
  try {
    git(root, ["merge-base", "--is-ancestor", a, b]);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} cwd @param {string[]} cmd @param {Record<string, string | undefined>} [env]
 * @returns {number}
 */
const run = (cwd, cmd, env = process.env) =>
  spawnSync(cmd[0] ?? "", cmd.slice(1), { cwd, stdio: "inherit", env })
    .status ?? 1;

/**
 * Why this landing can't go ahead, or null: the named parts must cover what the change needs, and live data
 * or paid services need Bryan's words. Compares `base` (main) with HEAD.
 * @param {string} root @param {{ parts: string, bryanOk?: string }} args @param {string} base
 */
function landingNeeds(root, args, base) {
  const changed = git(root, [
    "diff",
    "--name-only",
    "--no-renames",
    base,
    "HEAD",
  ])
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

/** @param {string[]} argv @param {string} cwd @returns {number} */
function main(argv, cwd) {
  const args = parseArgs(argv);
  if ("error" in args) {
    console.error(args.error);
    return 1;
  }
  const root = topLevel(cwd);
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
  if (git(root, ["status", "--porcelain", "--untracked-files=normal"]) !== "") {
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

  // In line: wait for the landing before this one, outside the lock's own process. The parts are checked
  // first against today's main, so a missing part fails now rather than after the wait.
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
    const busy =
      existsSync(lock) &&
      spawnSync("lockf", ["-k", "-s", "-t", "0", lock, "true"], {
        stdio: "ignore",
      }).status === 75;
    if (busy) {
      let holder = "another landing";
      try {
        const h = JSON.parse(readFileSync(holderFile, "utf8"));
        holder = `${h.branch} (since ${h.since.slice(11, 16)} UTC, ${h.parts})`;
      } catch {
        /* unknown holder */
      }
      say(`waiting for ${holder} to land; you're next in line once it's done.`);
    }
    const r = spawnSync(
      "lockf",
      [
        "-k",
        "-t",
        String(WAIT),
        lock,
        process.execPath,
        import.meta.filename,
        ...argv,
      ],
      { cwd, stdio: "inherit", env: { ...process.env, PL_LAND_HELD: "1" } },
    );
    if (r.status === 75)
      console.error(`land: gave up after ${WAIT} s in line.`);
    return r.status ?? 1;
  }

  const started = Date.now();
  writeFileSync(
    holderFile,
    JSON.stringify({
      branch,
      parts: args.parts,
      since: new Date().toISOString(),
      host: hostname(),
    }) + "\n",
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
  const log = (
    /** @type {string} */ result,
    /** @type {Record<string, unknown>} */ more = {},
  ) =>
    appendFileSync(
      join(shared, "land.jsonl"),
      JSON.stringify({
        at: new Date().toISOString(),
        branch,
        parts: args.parts,
        result,
        seconds: {
          ...seconds,
          total: Math.round((Date.now() - started) / 1000),
        },
        ...more,
      }) + "\n",
    );

  let head = "";
  for (let attempt = 1; ; attempt++) {
    // 1. The landing commit: "Merge branch '<branch>'" with main as its first parent (main's history reads
    // as before), built without touching the main checkout; the branch fast-forwards to it.
    const before = git(root, ["rev-parse", "HEAD"]);
    const mainAt = git(root, ["rev-parse", "main"]);
    const parents = git(root, ["rev-list", "--parents", "-n", "1", before])
      .split(" ")
      .slice(1);
    if (parents.length === 2 && parents[0] === mainAt) {
      // An earlier landing of this branch built it and main hasn't moved since: the same commit, so the
      // checks recorded on it count.
      head = before;
      say(
        `landing ${head.slice(0, 8)} again (main is still ${mainAt.slice(0, 8)}).`,
      );
    } else {
      say(`merging ${branch} onto main (${mainAt.slice(0, 8)}).`);
      const merged = spawnSync(
        "git",
        ["merge-tree", "--write-tree", "--name-only", mainAt, before],
        {
          cwd: root,
          encoding: "utf8",
        },
      );
      if (merged.status !== 0) {
        console.error(
          `land: ${branch} and main conflict${merged.stdout ? ` in:\n  ${merged.stdout.split("\n").slice(1).filter(Boolean).slice(0, 8).join("\n  ")}` : ""}\n` +
            "Merge main into your branch yourself, resolve, commit, and land again.",
        );
        log("conflict");
        return 1;
      }
      const tree = merged.stdout.split("\n")[0] ?? "";
      if (git(root, ["diff", "--name-only", mainAt, tree]) === "") {
        say("main already has everything on this branch: nothing to land.");
        log("nothing");
        return 0;
      }
      head = git(root, [
        "commit-tree",
        tree,
        "-p",
        mainAt,
        "-p",
        before,
        "-m",
        `Merge branch '${branch}': ${args.what}`,
      ]);
      if (run(root, ["git", "merge", "--ff-only", "--quiet", head]) !== 0) {
        console.error("land: couldn't move the branch to the landing commit.");
        log("merge");
        return 1;
      }
    }
    const lockChanged =
      git(root, [
        "diff",
        "--name-only",
        before,
        head,
        "--",
        "pnpm-lock.yaml",
      ]) !== "";
    if (
      lockChanged &&
      run(root, ["pnpm", "install", "--frozen-lockfile", "--offline"]) !== 0
    ) {
      console.error("land: pnpm install failed after the merge.");
      log("install");
      return 1;
    }

    // 2. The parts cover the change.
    const changed = git(root, [
      "diff",
      "--name-only",
      "--no-renames",
      mainAt,
      head,
    ])
      .split("\n")
      .filter(Boolean);
    const refused = landingNeeds(root, args, mainAt);
    if (refused) {
      console.error(refused);
      log("refused");
      return 1;
    }

    // 3. The release checks on this exact commit, unless they already passed on it.
    const results = readResults(sharedDir(cwd, "checks"), head);
    if (passedRelease(results, (c) => identity(root, c))) {
      say(
        `the release checks already passed on ${head.slice(0, 8)}; not running them again.`,
      );
    } else {
      say(
        `release checks on ${head.slice(0, 8)} (${changed.length} files main gains).`,
      );
      if (
        timed("checks", () =>
          run(root, [
            process.execPath,
            join(root, "scripts/checks.mjs"),
            "release",
          ]),
        ) !== 0
      ) {
        console.error(
          "land: the release checks failed; main is untouched. Fix it on your branch and land again " +
            "(a test listed as failing alone is a real failure; see docs/gotchas/testing.md).",
        );
        log("checks-failed", { commit: head });
        return 1;
      }
    }

    // 4. Main moves to exactly that commit.
    if (git(mainRoot, ["symbolic-ref", "--short", "HEAD"]) !== "main") {
      console.error(
        `land: the main checkout (${mainRoot}) isn't on main; nothing landed.`,
      );
      log("main-checkout");
      return 1;
    }
    const mainBefore = git(mainRoot, ["rev-parse", "HEAD"]);
    if (isAncestor(mainRoot, mainBefore, head)) {
      if (run(mainRoot, ["git", "merge", "--ff-only", "--quiet", head]) === 0)
        break;
      console.error(
        `land: the checks passed on ${head.slice(0, 8)}, but the main checkout (${mainRoot}) wouldn't fast-forward ` +
          "(uncommitted files there?). Nothing landed; once it's clear, land again: the checks won't run twice.",
      );
      log("main-checkout", { commit: head });
      return 1;
    }
    // Someone put work on main outside the line: merge it and check the small difference again.
    if (attempt >= TRIES) {
      console.error(
        `land: main kept moving under the landing (${TRIES} tries); nothing landed. Land again.`,
      );
      log("main-moved");
      return 1;
    }
    say(
      "main moved during the checks (a merge outside `npm run land`); merging it and checking again.",
    );
  }
  say(`main is now ${head.slice(0, 8)}.`);

  // 5. Live.
  if (args.parts === "none") {
    say("landed; nothing to deploy (none).");
    log("landed", { commit: head });
    return 0;
  }
  const parts = checkParts(args.parts, []).parts;
  if (
    timed("deploy", () =>
      run(mainRoot, [
        process.execPath,
        "scripts/deploy.mjs",
        "row",
        parts.join(","),
        args.what,
        ...(args.bryanOk ? ["--notes", `Bryan: ${args.bryanOk}`] : []),
      ]),
    ) !== 0 ||
    run(root, ["git", "merge", "--ff-only", "--quiet", "main"]) !== 0
  ) {
    console.error(
      `land: landed on main as ${head.slice(0, 8)}, but the rollback row failed; nothing deployed. ` +
        `Write it in the main checkout, then deploy ${parts.join(",")} from main (docs/rules.md, Deploying).`,
    );
    log("row-failed", { commit: head });
    return 1;
  }
  const where = deployDir(root);
  if (
    where !== root &&
    (run(where, ["git", "checkout", "--quiet", "--detach", "main"]) !== 0 ||
      run(where, ["pnpm", "install", "--frozen-lockfile", "--silent"]) !== 0)
  ) {
    console.error(
      `land: on main as ${head.slice(0, 8)} but ${where} couldn't be moved to it; nothing deployed. ` +
        `Deploy from main by hand (node scripts/deploy.mjs release ${parts.join(",")}).`,
    );
    log("deploy-failed", { commit: head });
    return 1;
  }
  const deployed = timed("deploy", () =>
    run(where, [
      join(where, "scripts/heavy.sh"),
      process.execPath,
      "scripts/deploy.mjs",
      "release",
      parts.join(","),
      "--who",
      `land ${branch}`,
    ]),
  );
  if (deployed !== 0) {
    console.error(
      `land: on main as ${head.slice(0, 8)} but the deploy of ${parts.join(",")} failed. Main is ahead of live: ` +
        `fix forward and land the fix, or deploy again from main (node scripts/deploy.mjs release ${parts.join(",")}).`,
    );
    log("deploy-failed", { commit: head });
    return 1;
  }
  say(
    `landed and live: ${parts.join(", ")} from ${git(root, ["rev-parse", "--short", "HEAD"])}.`,
  );
  log("live", { commit: head });
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2), process.cwd()));
