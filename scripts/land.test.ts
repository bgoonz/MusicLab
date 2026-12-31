import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { BROWSER, STANDARD } from "./checks.mjs";
import { checkParts, partsFor } from "./release/deploy-parts.mjs";
import { deployDir, parseArgs, passedRelease } from "./land.mjs";

const sources = new Map([
  [
    "apps/web/src/main.tsx",
    'import { styles } from "@practice-lab/sdk/styles";',
  ],
  [
    "apps/sandbox/src/run.ts",
    'import { clock } from "@practice-lab/sdk";\nimport("@practice-lab/sdk/lean");',
  ],
  [
    "packages/sdk/package.json",
    JSON.stringify({
      name: "@practice-lab/sdk",
      exports: {
        ".": "./src/index.ts",
        "./styles": "./src/styles.ts",
        "./lean": "./src/lean.ts",
      },
    }),
  ],
  ["packages/sdk/src/index.ts", 'export * from "./clock";'],
  ["packages/sdk/src/clock.ts", "export const clock = 1;"],
  ["packages/sdk/src/styles.ts", "export const styles = 1;"],
  ["packages/sdk/src/lean.ts", "export const lean = 1;"],
  [
    "packages/sdk/src/standalone.ts",
    'import { installLab } from "./index";\nimport { player } from "./player";',
  ],
  ["packages/sdk/src/player.ts", "export const player = 1;"],
]);

describe("partsFor", () => {
  const parts = (changed: string[]) => partsFor(changed, sources).parts;

  it("ships each app where its code runs", () => {
    expect(parts(["apps/web/src/app/Sidebar.tsx"])).toEqual(["app"]);
    expect(parts(["templates/metronome.html"])).toEqual(["worker", "app"]);
    expect(parts(["apps/sandbox/src/run.ts"])).toEqual(["sandbox"]);
    expect(parts(["apps/worker/src/app.ts"])).toEqual(["worker"]);
    expect(parts(["firestore.rules"])).toEqual(["rules"]);
  });

  it("ships what the templates folder shares with the app and the builder to both", () => {
    for (const file of [
      "templates/feature-flags.ts",
      "templates/catalog-status.ts",
      "templates/README.md",
    ])
      expect(parts([file]), file).toEqual(["worker", "app"]);
    expect(parts(["templates/templates.test.ts"])).toEqual([]);
  });

  it("ships package code to whichever bundles hold it, and the builder's sources to the Worker", () => {
    expect(parts(["packages/sdk/src/lean.ts"])).toEqual(["sandbox"]);
    expect(parts(["packages/sdk/src/styles.ts"])).toEqual(["app"]);
    expect(parts(["packages/sdk/REFERENCE.md"])).toEqual(["worker"]);
    expect(parts(["packages/generator/src/prompt.ts"])).toEqual(["worker"]);
    expect(parts(["packages/protocol/src/messages.ts"])).toContain("worker");
  });

  it("ships the app with what a downloaded tool's player holds, which only the app build puts on the site", () => {
    expect(parts(["packages/sdk/src/standalone.ts"])).toEqual(["app"]);
    expect(parts(["packages/sdk/src/player.ts"])).toEqual(["app"]);
    expect(parts(["packages/sdk/src/score/sheet-standalone-stub.ts"])).toEqual([
      "app",
    ]);
    expect(parts(["packages/sdk/src/clock.ts"])).toEqual(["sandbox", "app"]);
  });

  it("ships the sandbox when the addresses it is built with change, and Ask AI's services list to the Worker", () => {
    expect(parts(["deploy.json"])).toEqual(["sandbox", "app"]);
    expect(parts(["apps/web/src/admin/system/services.ts"])).toEqual([
      "worker",
      "app",
    ]);
  });

  it("ships nothing for notes, tests and tooling", () => {
    expect(
      parts([
        "docs/rules.md",
        "HANDOFF.md",
        "scripts/land.mjs",
        "tests/e2e/home.spec.ts",
        "apps/web/src/x.test.ts",
      ]),
    ).toEqual([]);
  });

  it("marks live data and paid services as Bryan's", () => {
    const r = partsFor(
      [
        "apps/worker/migrations/0025_x.sql",
        "services/stems/app.py",
        "apps/worker/src/a.ts",
      ],
      sources,
    );
    expect(r.needsBryan).toEqual([
      "apps/worker/migrations/0025_x.sql",
      "services/stems/app.py",
    ]);
    expect(r.parts).toEqual(["worker"]);
    // A migration on its own is applied by the Worker's deploy, so it can't land as "none".
    expect(
      partsFor(["apps/worker/migrations/0025_x.sql"], sources).parts,
    ).toEqual(["worker"]);
  });
});

describe("checkParts", () => {
  it("accepts named parts that cover the change, in any order", () => {
    expect(checkParts("app,sandbox", ["sandbox", "app"])).toEqual({
      parts: ["sandbox", "app"],
      missing: [],
    });
    expect(checkParts("none", [])).toEqual({ parts: [], missing: [] });
  });

  it("lists what's missing, and refuses an unknown part", () => {
    expect(checkParts("app", ["sandbox", "app"]).missing).toEqual(["sandbox"]);
    expect(checkParts("none", ["worker"]).missing).toEqual(["worker"]);
    expect(checkParts("site", []).error).toContain("not a part: site");
  });
});

describe("land's arguments", () => {
  it("takes the parts, what goes out and Bryan's words", () => {
    expect(parseArgs(["app", "Card fix"])).toEqual({
      parts: "app",
      what: "Card fix",
    });
    expect(
      parseArgs(["worker", "Notes", "--bryan-ok", "yes, apply 0025"]),
    ).toEqual({
      parts: "worker",
      what: "Notes",
      bryanOk: "yes, apply 0025",
    });
    expect(parseArgs(["app"])).toHaveProperty("error");
    expect(parseArgs(["app", "x", "--bryan-ok"])).toHaveProperty("error");
  });
});

describe("passedRelease", () => {
  const key = (c: { name: string }) =>
    "k:" + (c.name.startsWith("browser") ? "browser" : c.name);
  const pass = (name: string, k = key({ name })) => ({
    name,
    ok: true,
    key: k,
  });
  const standard = Object.fromEntries(
    STANDARD.map((c) => [c.name, pass(c.name)]),
  );

  it("needs the four standard checks and a browser run, full or affected, with today's tools", () => {
    expect(
      passedRelease({ ...standard, [BROWSER.name]: pass(BROWSER.name) }, key),
    ).toBe(true);
    expect(
      passedRelease(
        {
          ...standard,
          "browser-affected": pass("browser-affected", "k:browser"),
        },
        key,
      ),
    ).toBe(true);
    expect(passedRelease(standard, key)).toBe(false);
    expect(
      passedRelease(
        { ...standard, [BROWSER.name]: pass(BROWSER.name, "old tools") },
        key,
      ),
    ).toBe(false);
    // Both ran on this commit: the later one says.
    const both = (full: boolean, affected: boolean) =>
      passedRelease(
        {
          ...standard,
          [BROWSER.name]: {
            ...pass(BROWSER.name),
            ok: full,
            at: "2026-12-30T10:00:00Z",
          },
          "browser-affected": {
            ...pass("browser-affected", "k:browser"),
            ok: affected,
            at: "2026-12-30T09:00:00Z",
          },
        },
        key,
      );
    expect(both(false, true)).toBe(false);
    expect(both(true, false)).toBe(true);
    const { lint: _lint, ...noLint } = standard;
    expect(
      passedRelease({ ...noLint, [BROWSER.name]: pass(BROWSER.name) }, key),
    ).toBe(false);
  });
});

// Each test builds real repositories and runs git many times: on a loaded Mac (a release run beside
// other suites) that takes well over vitest's 5 s default.
const slow = { timeout: 60_000 };
// Skipped on Linux (cloud sessions, GitHub's checks): it has no `lockf`, and nothing lands from there.
const endToEnd = describe.skipIf(process.platform === "linux");
endToEnd("npm run land, end to end in a scratch repository", slow, () => {
  // A main checkout and a worktree on a branch; scripts/checks.mjs is a stub that passes unless FAIL exists.
  const setup = () => {
    const base = mkdtempSync(join(tmpdir(), "pl-land-"));
    const main = join(base, "main");
    const wt = join(base, "wt");
    const shared = join(base, "shared");
    const git = (cwd: string, ...args: string[]) =>
      execFileSync(
        "git",
        [
          "-c",
          "user.name=fixture",
          "-c",
          "user.email=test@example.invalid",
          "-c",
          "commit.gpgSign=false",
          ...args,
        ],
        {
          cwd,
          encoding: "utf8",
        },
      ).trim();
    mkdirSync(join(main, "scripts"), { recursive: true });
    git(base, "init", "-q", "-b", "main", main);
    writeFileSync(
      join(main, "scripts/checks.mjs"),
      'import { existsSync } from "node:fs";\nprocess.exit(existsSync("FAIL") ? 1 : 0);\n',
    );
    writeFileSync(join(main, "a.txt"), "a\n");
    git(main, "add", ".");
    git(main, "commit", "-qm", "start");
    git(main, "worktree", "add", "-q", "-b", "feat", wt);
    const land = (...args: string[]) =>
      spawnSync(
        process.execPath,
        [join(import.meta.dirname, "land.mjs"), ...args],
        {
          cwd: wt,
          encoding: "utf8",
          env: {
            ...process.env,
            PRACTICE_LAB_SHARED_DIR: shared,
            PL_LAND_HELD: "",
          },
        },
      );
    return { base, main, wt, git, land };
  };
  const made: string[] = [];
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("puts the branch on main as one merge commit, main first, and leaves main alone when checks fail", () => {
    const r = setup();
    made.push(r.base);
    // main moves on while the branch works
    writeFileSync(join(r.main, "m.txt"), "m\n");
    r.git(r.main, "add", "m.txt");
    r.git(r.main, "commit", "-qm", "on main");
    const mainBefore = r.git(r.main, "rev-parse", "HEAD");
    writeFileSync(join(r.wt, "FAIL"), "");
    writeFileSync(join(r.wt, "b.txt"), "b\n");
    r.git(r.wt, "add", "FAIL", "b.txt");
    r.git(r.wt, "commit", "-qm", "work");

    const failed = r.land("none", "Notes");
    expect(failed.status, failed.stderr).toBe(1);
    expect(failed.stderr).toContain("main is untouched");
    expect(r.git(r.main, "rev-parse", "HEAD")).toBe(mainBefore);

    r.git(r.wt, "rm", "-q", "FAIL");
    r.git(r.wt, "commit", "-qm", "fix");
    const ok = r.land("none", "Notes");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    const head = r.git(r.main, "rev-parse", "HEAD");
    expect(r.git(r.main, "log", "-1", "--format=%s")).toBe(
      "Merge branch 'feat': Notes",
    );
    expect(r.git(r.main, "rev-parse", "HEAD^1")).toBe(mainBefore);
    expect(r.git(r.wt, "rev-parse", "HEAD")).toBe(head);
    expect(r.git(r.main, "status", "--porcelain")).toBe("");
    expect(readFileSync(join(r.main, "b.txt"), "utf8")).toBe("b\n");
    const logged = readFileSync(join(r.base, "shared/land.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
    expect(logged.map((l) => l.result)).toEqual(["checks-failed", "landed"]);
  });

  it("refuses parts that don't cover the change before waiting in line, and a conflict without touching main", () => {
    const r = setup();
    made.push(r.base);
    mkdirSync(join(r.wt, "apps/worker/src"), { recursive: true });
    writeFileSync(join(r.wt, "apps/worker/src/app.ts"), "export {};\n");
    writeFileSync(join(r.wt, "a.txt"), "branch\n");
    r.git(r.wt, "add", ".");
    r.git(r.wt, "commit", "-qm", "worker");
    const refused = r.land("none", "Worker change");
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain("also needs worker");

    writeFileSync(join(r.main, "a.txt"), "main\n");
    r.git(r.main, "commit", "-qam", "conflicting");
    const mainBefore = r.git(r.main, "rev-parse", "HEAD");
    const conflict = r.land("worker", "Worker change");
    expect(conflict.status).toBe(1);
    expect(conflict.stderr).toContain("conflict");
    expect(r.git(r.main, "rev-parse", "HEAD")).toBe(mainBefore);
  });

  it("resolves a HANDOFF.md conflict itself, keeping both sides", () => {
    const r = setup();
    made.push(r.base);
    writeFileSync(join(r.main, "HANDOFF.md"), "# Handoff\n- main's note\n");
    r.git(r.main, "add", "HANDOFF.md");
    r.git(r.main, "commit", "-qm", "main handoff");
    r.git(r.wt, "merge", "-q", "main");
    writeFileSync(join(r.main, "HANDOFF.md"), "# Handoff\n- main again\n");
    r.git(r.main, "commit", "-qam", "main handoff 2");
    writeFileSync(join(r.wt, "HANDOFF.md"), "# Handoff\n- feat's note\n");
    r.git(r.wt, "commit", "-qam", "feat handoff");
    const ok = r.land("none", "Notes");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    expect(ok.stdout).toContain("kept both sides");
    expect(readFileSync(join(r.main, "HANDOFF.md"), "utf8")).toBe(
      "# Handoff\n- main again\n- feat's note\n",
    );
  });

  // A second worktree on feat2, signed up as waiting (its pid: this test process, which is alive).
  const addWaiter = (
    r: ReturnType<typeof setup>,
    files: Record<string, string>,
  ) => {
    const wt2 = join(r.base, "wt2");
    r.git(r.main, "worktree", "add", "-q", "-b", "feat2", wt2);
    for (const [f, t] of Object.entries(files)) writeFileSync(join(wt2, f), t);
    r.git(wt2, "add", ...Object.keys(files));
    r.git(wt2, "commit", "-qm", "feat2 work");
    mkdirSync(join(r.base, "shared/land-queue"), { recursive: true });
    writeFileSync(
      join(r.base, "shared/land-queue/feat2.json"),
      JSON.stringify({
        branch: "feat2",
        parts: "none",
        what: "Second",
        worktree: wt2,
        head: r.git(wt2, "rev-parse", "HEAD"),
        pid: process.pid,
        since: new Date().toISOString(),
      }),
    );
    // What feat2's own process does once it gets the lock.
    const wake = () =>
      spawnSync(
        process.execPath,
        [join(import.meta.dirname, "land.mjs"), "none", "Second"],
        {
          cwd: wt2,
          encoding: "utf8",
          env: {
            ...process.env,
            PRACTICE_LAB_SHARED_DIR: join(r.base, "shared"),
            PL_LAND_HELD: "1",
            PL_LAND_PID: String(process.pid),
          },
        },
      );
    return { wt2, wake };
  };
  const results = (r: ReturnType<typeof setup>) =>
    readFileSync(join(r.base, "shared/land.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));

  it("lands the waiting branches with it in one train: one check run, each its own result", () => {
    const r = setup();
    made.push(r.base);
    const w = addWaiter(r, { "c.txt": "c\n" });
    writeFileSync(join(r.wt, "b.txt"), "b\n");
    r.git(r.wt, "add", "b.txt");
    r.git(r.wt, "commit", "-qm", "work");
    const mainBefore = r.git(r.main, "rev-parse", "HEAD");

    const ok = r.land("none", "First");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    expect(ok.stdout).toContain("taking 1 waiting landing along: feat2");
    expect(
      r
        .git(
          r.main,
          "log",
          "--first-parent",
          "--format=%s",
          `${mainBefore}..main`,
        )
        .split("\n"),
    ).toEqual(["Merge branch 'feat2': Second", "Merge branch 'feat': First"]);
    expect(readFileSync(join(r.main, "c.txt"), "utf8")).toBe("c\n");
    expect(r.git(r.wt, "rev-parse", "HEAD")).toBe(
      r.git(r.main, "rev-parse", "HEAD^1"),
    );
    expect(results(r).map((l) => [l.branch, l.result])).toEqual([
      ["feat", "landed"],
      ["feat2", "landed"],
    ]);

    // feat2's process gets the lock, finds its result, moves its branch and exits without landing again.
    const woke = w.wake();
    expect(woke.status, woke.stdout + woke.stderr).toBe(0);
    expect(woke.stdout).toContain("landed");
    expect(r.git(w.wt2, "rev-parse", "HEAD")).toBe(
      r.git(r.main, "rev-parse", "HEAD"),
    );
    expect(results(r)).toHaveLength(2);
  });

  it("logs the commit main ends in when docs land beside a train", () => {
    const r = setup();
    made.push(r.base);
    // The release checks take a while: meanwhile a docs landing moves main.
    writeFileSync(
      join(r.main, "scripts/checks.mjs"),
      `import { execFileSync } from "node:child_process";
       import { mkdirSync, writeFileSync } from "node:fs";
       const main = ${JSON.stringify(r.main)};
       const git = (...args) => execFileSync("git", ["-c", "user.name=fixture", "-c",
         "user.email=test@example.invalid", "-c", "commit.gpgSign=false", ...args], { cwd: main });
       if (process.argv[2] === "release") {
         mkdirSync(main + "/docs", { recursive: true });
         writeFileSync(main + "/docs/note.md", "a note");
         git("add", "docs/note.md");
         git("commit", "-qm", "Docs beside the release");
       }
      `,
    );
    r.git(r.main, "commit", "-qam", "checks");
    r.git(r.wt, "merge", "-q", "--ff-only", "main");
    const w = addWaiter(r, { "c.txt": "c\n" });
    writeFileSync(join(r.wt, "b.txt"), "b\n");
    r.git(r.wt, "add", "b.txt");
    r.git(r.wt, "commit", "-qm", "work");

    const ok = r.land("none", "First");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    expect(ok.stdout).toContain("docs landed on main during the checks");
    const head = r.git(r.main, "rev-parse", "HEAD");
    expect(r.git(r.main, "log", "-1", "--format=%s", "HEAD^1")).toBe(
      "Docs beside the release",
    );
    // feat keeps its own commit in the train; feat2, the last one aboard, has the one main moved to.
    const [first, second] = results(r);
    expect(first).toMatchObject({ branch: "feat", result: "landed" });
    expect(r.git(r.main, "log", "-1", "--format=%s", first.commit)).toBe(
      "Merge branch 'feat': First",
    );
    expect(second).toMatchObject({
      branch: "feat2",
      result: "landed",
      commit: head,
    });
    // Both branches follow, by fast-forward.
    expect(r.git(r.wt, "rev-parse", "HEAD")).toBe(first.commit);
    expect(r.git(r.wt, "rev-parse", "--abbrev-ref", "HEAD")).toBe("feat");
    const woke = w.wake();
    expect(woke.status, woke.stdout + woke.stderr).toBe(0);
    expect(woke.stderr).not.toContain("couldn't fast-forward");
    expect(r.git(w.wt2, "rev-parse", "HEAD")).toBe(head);
    expect(r.git(w.wt2, "status", "--porcelain")).toBe("");
  });

  it("falls back to one at a time when the train's checks fail", () => {
    const r = setup();
    made.push(r.base);
    const w = addWaiter(r, { FAIL: "" });
    writeFileSync(join(r.wt, "b.txt"), "b\n");
    r.git(r.wt, "add", "b.txt");
    r.git(r.wt, "commit", "-qm", "work");

    const ok = r.land("none", "First");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    expect(r.git(r.main, "log", "-1", "--format=%s")).toBe(
      "Merge branch 'feat': First",
    );
    expect(results(r).map((l) => l.result)).toEqual(["train-failed", "landed"]);
    expect(r.git(r.wt, "rev-parse", "--abbrev-ref", "HEAD")).toBe("feat");

    // feat2 then lands alone, takes nobody, and fails on its own.
    const alone = w.wake();
    expect(alone.status).toBe(1);
    expect(alone.stderr).toContain("main is untouched");
    expect(results(r).map((l) => l.result)).toEqual([
      "train-failed",
      "landed",
      "checks-failed",
    ]);
  });

  it("never takes a landing that didn't sign up, or one whose branch moved since", () => {
    const r = setup();
    made.push(r.base);
    const w = addWaiter(r, { "c.txt": "c\n" });
    writeFileSync(join(w.wt2, "d.txt"), "d\n");
    r.git(w.wt2, "add", "d.txt");
    r.git(w.wt2, "commit", "-qm", "more");
    writeFileSync(join(r.wt, "b.txt"), "b\n");
    r.git(r.wt, "add", "b.txt");
    r.git(r.wt, "commit", "-qm", "work");
    const ok = r.land("none", "First");
    expect(ok.status, ok.stdout + ok.stderr).toBe(0);
    expect(r.git(r.main, "log", "-1", "--format=%s")).toBe(
      "Merge branch 'feat': First",
    );
    expect(results(r).map((l) => l.branch)).toEqual(["feat"]);
  });
});

describe("deployDir", () => {
  it("deploys from a folder holding the env files, else from the branch's worktree", () => {
    const dir = mkdtempSync(join(tmpdir(), "land-deploy-"));
    try {
      expect(deployDir("/branch", { PL_DEPLOY_DIR: dir })).toBe("/branch");
      writeFileSync(join(dir, ".env"), "");
      mkdirSync(join(dir, "apps/web"), { recursive: true });
      expect(deployDir("/branch", { PL_DEPLOY_DIR: dir })).toBe("/branch");
      writeFileSync(join(dir, "apps/web/.env.local"), "");
      expect(deployDir("/branch", { PL_DEPLOY_DIR: dir })).toBe(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("prefers the main checkout's scratch/release, from any worktree, over the old folder", () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), "land-release-")));
    try {
      const main = join(base, "main");
      const wt = join(main, ".claude/worktrees/feat");
      const home = join(base, "home");
      const old = join(home, "Developer", "pl-release-main");
      const git = (...args: string[]) =>
        execFileSync(
          "git",
          ["-c", "user.name=t", "-c", "user.email=t@t", ...args],
          {
            cwd: main,
            stdio: "ignore",
          },
        );
      const release = (dir: string) => {
        mkdirSync(join(dir, "apps/web"), { recursive: true });
        writeFileSync(join(dir, ".env"), "");
        writeFileSync(join(dir, "apps/web/.env.local"), "");
      };
      mkdirSync(main);
      git("init", "-q", "-b", "main");
      git("commit", "-q", "--allow-empty", "-m", "start");
      git("worktree", "add", "-q", "-b", "feat", wt);
      expect(deployDir(wt, {}, home)).toBe(wt);
      release(old);
      expect(deployDir(wt, {}, home)).toBe(old);
      release(join(main, "scratch/release"));
      expect(deployDir(wt, {}, home)).toBe(join(main, "scratch/release"));
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});
