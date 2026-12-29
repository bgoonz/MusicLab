import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { CHAT_DOCS, chatDocs, mainLock, notDocs } from "./land-docs.mjs";
import { holdLock, lockHeld } from "./lockf.mjs";

const made: string[] = [];
const temp = () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "pl-land-docs-")));
  made.push(dir);
  return dir;
};
// After them all: the landings below run side by side.
afterAll(() => {
  for (const d of made.splice(0))
    rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

const gitIn = (cwd: string, ...args: string[]) =>
  execFileSync(
    "git",
    [
      ...["-c", "user.name=fixture"],
      ...["-c", "user.email=test@example.invalid"],
      ...["-c", "commit.gpgSign=false"],
      ...args,
    ],
    { cwd, encoding: "utf8", stdio: "pipe" },
  ).trim();

const put = (cwd: string, file: string, text: string) => {
  mkdirSync(join(cwd, file, ".."), { recursive: true });
  writeFileSync(join(cwd, file), text);
};

const CHAT = `import rules from "../../../docs/rules.md?raw";
const all = import.meta.glob("../../../docs/code-architecture/*.md", { query: "?raw" });
`;

// The stubs run beside the real land.mjs. checks.mjs logs "<kind> <commit>"; a hook (a script beside main)
// runs once in the middle of the release checks, another in the middle of the deploy.
const HOOK = (name: string, base: string) =>
  `const hook = ${JSON.stringify(join(base, name))}, ran = ${JSON.stringify(join(base, `ran-${name}`))};
if (existsSync(hook)) { renameSync(hook, ran); spawnSync(process.execPath, [ran], { stdio: "inherit", env: { ...process.env, LAND_PID: String(process.ppid) } }); }
`;
const IMPORTS = `import { spawnSync, execFileSync } from "node:child_process";
import { appendFileSync, existsSync, renameSync } from "node:fs";
const head = () => execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
`;

const setup = () => {
  const base = temp();
  const main = join(base, "main");
  const shared = join(base, "shared");
  const release = join(base, "release");
  const log = join(base, "calls.log");
  mkdirSync(main);
  gitIn(base, "init", "-q", "-b", "main", main);
  put(
    main,
    "scripts/checks.mjs",
    `${IMPORTS}const kind = process.argv[2];
appendFileSync(${JSON.stringify(log)}, kind + " " + head() + "\\n");
if (kind === "release") {
${HOOK("during-checks.mjs", base)}}
if (kind === "standard") {
${HOOK("during-quick-checks.mjs", base)}}
process.exit(existsSync("docs/FAIL.md") || existsSync("FAIL") ? 1 : 0);
`,
  );
  put(
    main,
    "scripts/deploy.mjs",
    `${IMPORTS}const [step, parts] = process.argv.slice(2);
if (step === "row") {
  appendFileSync("docs/rollback.md", "row " + parts + "\\n");
  execFileSync("git", ["-c", "user.name=f", "-c", "user.email=f@example.invalid", "commit", "-qm", "Rollback row", "--", "docs/rollback.md"]);
} else {
  const before = head();
${HOOK("during-deploy.mjs", base)}
  appendFileSync(${JSON.stringify(log)}, "deploy " + parts + " " + before + (head() === before ? "" : " MOVED") + "\\n");
}
`,
  );
  mkdirSync(join(main, "scripts"), { recursive: true });
  copyFileSync(
    join(import.meta.dirname, "heavy.sh"),
    join(main, "scripts/heavy.sh"),
  );
  // The release folder's `pnpm install`: a lockfile with nothing in it, as in land-pending.test.ts.
  const real = (file: string) =>
    readFileSync(join(import.meta.dirname, "..", file), "utf8");
  const { packageManager } = JSON.parse(real("package.json"));
  put(main, "package.json", JSON.stringify({ private: true, packageManager }));
  put(
    main,
    "pnpm-lock.yaml",
    real("pnpm-lock.yaml").split(/^(?=---$)/m)[0] +
      "---\nlockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n",
  );
  put(main, ".gitattributes", "* text=auto eol=lf\n");
  put(main, ".gitignore", ".env*\nnode_modules\n");
  put(main, CHAT_DOCS, CHAT);
  put(main, "HANDOFF.md", "# Handoff\n\n- start\n");
  put(main, "docs/rollback.md", "# Rollback\n");
  put(main, "docs/guide.md", "# Guide\n\nfirst\n");
  put(main, "docs/rules.md", "# Rules\n");
  gitIn(main, "add", ".");
  gitIn(main, "update-index", "--chmod=+x", "scripts/heavy.sh");
  gitIn(main, "commit", "-qm", "start");
  gitIn(main, "worktree", "add", "-q", "--detach", release);
  put(release, ".env", "");
  put(release, "apps/web/.env.local", "");

  /** A worktree on a new branch with these files committed. */
  const branch = (name: string, files: Record<string, string>) => {
    const wt = join(base, name);
    gitIn(main, "worktree", "add", "-q", "-b", name, wt);
    commit(wt, files);
    return wt;
  };
  const commit = (wt: string, files: Record<string, string>) => {
    for (const [f, t] of Object.entries(files)) put(wt, f, t);
    gitIn(wt, "add", ...Object.keys(files));
    gitIn(wt, "commit", "-qm", `work in ${Object.keys(files).join(", ")}`);
  };
  const env = {
    PRACTICE_LAB_SHARED_DIR: shared,
    PRACTICE_LAB_HEAVY_HELD: "1",
    PL_LAND_HELD: "",
    PL_LAND_PID: "",
    PL_LAND_TRAIN: "",
    PL_LAND_MAX_WAIT: "20",
    PL_DEPLOY_DIR: release,
  };
  const command = (parts: string, what: string) => [
    join(import.meta.dirname, "land.mjs"),
    parts,
    what,
  ];
  const start = (wt: string, parts: string, what: string, extra = {}) => {
    const child = spawn(process.execPath, command(parts, what), {
      cwd: wt,
      env: { ...process.env, ...env, ...extra },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    const done = new Promise<{
      status: number | null;
      stdout: string;
      stderr: string;
    }>((resolve) =>
      child.on("close", (status) => resolve({ status, stdout, stderr })),
    );
    return { child, done };
  };
  const land = (...args: Parameters<typeof start>) => start(...args).done;
  /**
   * Lands these in the middle of a stage of another landing. Call what it returns afterwards for how each ended
   * and where main was then.
   */
  const during = (
    stage: "during-checks" | "during-quick-checks" | "during-deploy",
    landings: { wt: string; what: string }[],
    extra = {},
  ) => {
    const result = join(base, `${stage}.json`);
    writeFileSync(
      join(base, `${stage}.mjs`),
      `import { spawnSync, execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const out = [];
for (const { wt, args } of ${JSON.stringify(landings.map((l) => ({ wt: l.wt, args: command("none", l.what) })))}) {
  const r = spawnSync(process.execPath, args, { cwd: wt, encoding: "utf8", env: { ...process.env, ...${JSON.stringify({ ...env, ...extra })} } });
  out.push({ status: r.status, out: r.stdout + r.stderr, main: execFileSync("git", ["rev-parse", "main"], { cwd: wt, encoding: "utf8" }).trim() });
}
writeFileSync(${JSON.stringify(result)}, JSON.stringify(out));
`,
    );
    return (): { status: number; out: string; main: string }[] =>
      JSON.parse(readFileSync(result, "utf8"));
  };
  const calls = () =>
    existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
  const kinds = () => calls().map((l) => l.split(" ")[0]);
  const show = (rev: string, file: string) =>
    gitIn(main, "show", `${rev}:${file}`);
  const mainAt = () => gitIn(main, "rev-parse", "main");
  const results = () =>
    readFileSync(join(shared, "land.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l))
      .map((l) => [l.branch, l.result, ...(l.route ? [l.route] : [])]);
  return {
    ...{ base, main, shared, branch, commit, land, start, during },
    ...{ calls, kinds, show, mainAt, results },
  };
};

const APP = { "apps/web/src/a.ts": "export {};\n" };
const slow = { timeout: 120_000 };

describe("which changes are docs only", slow, () => {
  it("reads the admin chat's docs from the Worker's own list", () => {
    const source = readFileSync(
      join(import.meta.dirname, "..", CHAT_DOCS),
      "utf8",
    );
    const inChat = chatDocs(source);
    expect(inChat("docs/rules.md")).toBe(true);
    expect(inChat("docs/code-architecture/10-testing.md")).toBe(true);
    expect(inChat("docs/code-architecture/deeper/x.md")).toBe(false);
    expect(inChat("docs/plans/a.md")).toBe(false);
    expect(inChat("docs/human-tasks.md")).toBe(false);
  });

  it("takes HANDOFF.md and Markdown under docs/, and nothing else", () => {
    const r = setup();
    const gained = (files: Record<string, string>, name: string) => {
      r.branch(name, files);
      return notDocs(r.main, "main", name);
    };
    expect(
      gained({ "HANDOFF.md": "x\n", "docs/plans/a b.md": "x\n" }, "plain"),
    ).toEqual([]);
    const refused = {
      "AGENTS.md": "x\n",
      "CLAUDE.md": "x\n",
      ".claude/skills/x/SKILL.md": "x\n",
      "scripts/x.mjs": "x\n",
      "docs/tool.html": "x\n",
      "packages/sdk/REFERENCE.md": "x\n",
      "apps/docs/x.md": "x\n",
    };
    expect(gained(refused, "other").sort()).toEqual(
      Object.keys(refused).sort(),
    );
    expect(gained({ "docs/rules.md": "x\n" }, "chat")).toEqual([
      "docs/rules.md (built into the admin chat)",
    ]);

    // A script renamed into docs/, a link and an executable aren't notes either.
    const wt = r.branch("odd", { "docs/ok.md": "x\n" });
    mkdirSync(join(wt, "docs/deep"));
    gitIn(wt, "mv", "scripts/checks.mjs", "docs/deep/checks.md");
    symlinkSync("../scripts/deploy.mjs", join(wt, "docs/link.md"));
    gitIn(wt, "add", "docs/link.md");
    gitIn(wt, "update-index", "--chmod=+x", "docs/ok.md");
    gitIn(wt, "commit", "-qm", "odd");
    expect(notDocs(r.main, "main", "odd").sort()).toEqual([
      "docs/link.md (not a plain file)",
      "docs/ok.md (not a plain file)",
      "scripts/checks.mjs",
    ]);

    // Nobody can tell which docs the Worker holds: none are plain.
    const gone = r.branch("gone", { "docs/a.md": "x\n" });
    gitIn(gone, "rm", "-q", CHAT_DOCS);
    gitIn(gone, "commit", "-qm", "gone");
    expect(notDocs(r.main, "main", "gone")).toContain(
      `docs/a.md (${CHAT_DOCS} not found)`,
    );
  });
});

// The lock is macOS's lockf, or scripts/lockf.mjs on Windows.
describe.runIf(["darwin", "win32"].includes(process.platform))(
  "docs landing beside a release",
  { ...slow, concurrent: true },
  () => {
    it("holds a lock for part of a script, and never past its end", () => {
      const file = join(temp(), "x.lock");
      const held = holdLock(file, 5);
      expect(held).not.toBeNull();
      expect(lockHeld(file)).toBe(true);
      expect(holdLock(file, 0)).toBeNull();
      held?.letGo();
      holdLock(file, 5)?.letGo();
      // A process killed while it holds the lock.
      const lockf = JSON.stringify(join(import.meta.dirname, "lockf.mjs"));
      spawnSync(process.execPath, [
        "--input-type=module",
        "-e",
        `const { holdLock } = await import(${lockf}); holdLock(${JSON.stringify(file)}, 5); process.kill(process.pid, "SIGKILL");`,
      ]);
      const after = holdLock(file, 5);
      expect(after).not.toBeNull();
      after?.letGo();
    });

    it("reaches main during the release checks; the release repeats only the quick checks and deploys what they passed", async () => {
      const r = setup();
      const app = r.branch("app", {
        ...APP,
        "HANDOFF.md": "# Handoff\n\n- the app's note\n",
      });
      const notes = r.branch("notes", {
        "docs/new.md": "# New\n",
        "HANDOFF.md": "# Handoff\n\n- the docs' note\n",
      });
      const before = r.mainAt();
      const docs = r.during("during-checks", [{ wt: notes, what: "Notes" }]);
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);

      // Docs were on main while the release was still testing.
      const [landed] = docs();
      expect(landed?.status, landed?.out).toBe(0);
      expect(gitIn(r.main, "rev-parse", `${landed?.main}^1`)).toBe(before);
      expect(r.show(landed!.main, "docs/new.md")).toBe("# New");
      expect(gitIn(notes, "rev-parse", "HEAD")).toBe(landed?.main);

      // One release run, one quick run for the docs, one for the two together, one deploy.
      const calls = r.calls();
      expect(r.kinds()).toEqual(["release", "standard", "standard", "deploy"]);
      const [tested, , together] = calls.map((c) => c.split(" ").at(-1) ?? "");
      const deployed = calls[3]!.split(" ")[2]!;
      expect(notDocs(r.main, tested!, together!)).toEqual([]);
      expect(gitIn(r.main, "rev-parse", `${together}^1`)).toBe(landed?.main);
      expect(gitIn(r.main, "rev-parse", `${deployed}^`)).toBe(together);
      expect(gitIn(r.main, "diff", "--name-only", together!, deployed)).toBe(
        "docs/rollback.md",
      );
      expect(gitIn(r.main, "log", "-1", "--format=%s", together!)).toBe(
        "Merge branch 'app': App change",
      );
      // Neither side's note is lost.
      expect(r.show("main", "HANDOFF.md")).toContain("- the app's note");
      expect(r.show("main", "HANDOFF.md")).toContain("- the docs' note");
      expect(gitIn(app, "rev-parse", "HEAD")).toBe(r.mainAt());
      expect(gitIn(r.main, "status", "--porcelain")).toBe("");
      expect(r.results()).toEqual([
        ["notes", "landed", "docs"],
        ["app", "live"],
      ]);
    });

    it("lands several during one release, which still repeats the quick checks once", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const one = r.branch("one", { "docs/one.md": "1\n" });
      const two = r.branch("two", { "docs/two.md": "2\n" });
      const docs = r.during("during-checks", [
        { wt: one, what: "One" },
        { wt: two, what: "Two" },
      ]);
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(docs().map((d) => d.status)).toEqual([0, 0]);
      expect(r.kinds()).toEqual([
        ...["release", "standard", "standard", "standard", "deploy"],
      ]);
      for (const file of ["docs/one.md", "docs/two.md", "apps/web/src/a.ts"])
        expect(r.show("main", file)).not.toBe("");
    });

    it("joins a train of several branches the same way, each branch ending on main", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const second = r.branch("second", {
        "apps/web/src/b.ts": "export {};\n",
      });
      const notes = r.branch("notes", { "docs/new.md": "# New\n" });
      mkdirSync(join(r.shared, "land-queue"), { recursive: true });
      writeFileSync(
        join(r.shared, "land-queue/second.json"),
        JSON.stringify({
          ...{ branch: "second", parts: "app", what: "Second" },
          ...{ worktree: second, head: gitIn(second, "rev-parse", "HEAD") },
          ...{ pid: process.pid, since: new Date().toISOString() },
        }),
      );
      const docs = r.during("during-checks", [{ wt: notes, what: "Notes" }]);
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(docs()[0]?.status, docs()[0]?.out).toBe(0);
      expect(r.kinds()).toEqual(["release", "standard", "standard", "deploy"]);
      const outcome = JSON.parse(
        readFileSync(join(r.shared, "land-queue/second.result.json"), "utf8"),
      );
      expect(outcome.result).toBe("live");
      for (const commit of [outcome.branchTo, "app", "notes"])
        gitIn(r.main, "merge-base", "--is-ancestor", commit, "main");
      expect(gitIn(app, "symbolic-ref", "--short", "HEAD")).toBe("app");
    });

    it("lands two started at the same moment, one after the other, keeping both HANDOFF.md notes", async () => {
      const r = setup();
      const one = r.branch("one", {
        "HANDOFF.md": "# Handoff\n\n- note one\n",
      });
      const two = r.branch("two", {
        "HANDOFF.md": "# Handoff\n\n- note two\n",
      });
      const [a, b] = await Promise.all([
        r.start(one, "none", "One").done,
        r.start(two, "none", "Two").done,
      ]);
      expect(a.status, a.stderr).toBe(0);
      expect(b.status, b.stderr).toBe(0);
      const handoff = r.show("main", "HANDOFF.md");
      expect(handoff).toContain("- note one");
      expect(handoff).toContain("- note two");
      expect(a.stdout + b.stdout).toContain("kept both sides");
      // Main is exactly the last commit that was checked.
      expect(r.calls().at(-1)).toBe(`standard ${r.mainAt()}`);
      expect(r.kinds()).toEqual(["standard", "standard"]);
    });

    it("leaves main and the release alone when the docs' own checks fail", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const bad = r.branch("bad", { "docs/FAIL.md": "x\n" });
      const before = r.mainAt();
      const docs = r.during("during-checks", [{ wt: bad, what: "Bad" }]);
      const release = await r.land(app, "app", "App change");
      expect(docs()[0]?.status).toBe(1);
      expect(docs()[0]?.out).toContain("main is untouched");
      expect(docs()[0]?.main).toBe(before);
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(r.kinds()).toEqual(["release", "standard", "deploy"]);
      expect(r.results()).toEqual([
        ["bad", "checks-failed", "docs"],
        ["app", "live"],
      ]);
    });

    it("lands while a release deploys, without changing what it deploys", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const notes = r.branch("notes", { "docs/new.md": "# New\n" });
      const docs = r.during("during-deploy", [{ wt: notes, what: "Notes" }]);
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(docs()[0]?.status, docs()[0]?.out).toBe(0);
      const deploy = r.calls().find((c) => c.startsWith("deploy"))!;
      expect(deploy).not.toContain("MOVED");
      expect(() => r.show(deploy.split(" ")[2]!, "docs/new.md")).toThrow();
      expect(r.show("main", "docs/new.md")).toBe("# New");
    });

    it("sends a mixed branch, and one with a doc the Worker holds, to the line", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const mixed = r.branch("mixed", {
        "docs/new.md": "x\n",
        "scripts/x.mjs": "x\n",
      });
      const chat = r.branch("chat", { "docs/rules.md": "# Rules 2\n" });
      const before = r.mainAt();
      const docs = r.during(
        "during-checks",
        [
          { wt: mixed, what: "Mixed" },
          { wt: chat, what: "Chat" },
        ],
        { PL_LAND_MAX_WAIT: "1" },
      );
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      const [m, c] = docs();
      expect(m?.out).toContain("stands in line: scripts/x.mjs.");
      expect(c?.out).toContain("docs/rules.md (built into the admin chat)");
      for (const d of [m, c]) {
        expect(d?.status).not.toBe(0);
        expect(d?.out).toContain("gave up after 1 s in line");
        expect(d?.main).toBe(before);
      }
      expect(r.kinds()).toEqual(["release", "deploy"]);
      // On its turn it gets the release checks.
      expect((await r.land(mixed, "none", "Mixed")).status).toBe(0);
      expect(r.kinds().at(-1)).toBe("release");
    });

    it("waits when it conflicts with the commit being released, or the release is from an older land.mjs", async () => {
      const r = setup();
      const app = r.branch("app", {
        ...APP,
        "docs/guide.md": "# Guide\n\nthe release's\n",
      });
      const notes = r.branch("notes", {
        "docs/guide.md": "# Guide\n\nthe docs'\n",
      });
      const before = r.mainAt();
      const docs = r.during("during-checks", [{ wt: notes, what: "Notes" }], {
        PL_LAND_MAX_WAIT: "1",
      });
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(docs()[0]?.out).toContain("conflicts with app, being released");
      expect(docs()[0]?.main).toBe(before);
      expect(r.kinds()).toEqual(["release", "deploy"]);

      const plain = r.branch("plain", { "docs/new.md": "x\n" });
      const held = holdLock(join(r.shared, "land.lock"), 5);
      writeFileSync(
        join(r.shared, "land-holder.json"),
        JSON.stringify({
          branch: "old",
          parts: "app",
          since: "2026-12-29T00:00",
        }),
      );
      const waited = await r.land(plain, "none", "Plain", {
        PL_LAND_MAX_WAIT: "1",
      });
      held?.letGo();
      expect(waited.stdout).toContain("older land.mjs");
      expect(waited.stderr).toContain("gave up after 1 s in line");
      const now = await r.land(plain, "none", "Plain");
      expect(now.status, now.stdout + now.stderr).toBe(0);
      expect(r.show("main", "docs/new.md")).toBe("x");
    });

    it("tests everything again when main gained more than docs", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      writeFileSync(
        join(r.base, "during-checks.mjs"),
        `import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
writeFileSync(${JSON.stringify(join(r.main, "code.mjs"))}, "1\\n");
const git = (...a) => execFileSync("git", ["-c", "user.name=f", "-c", "user.email=f@example.invalid", ...a], { cwd: ${JSON.stringify(r.main)} });
git("add", "code.mjs"); git("commit", "-qm", "by hand");
`,
      );
      const release = await r.land(app, "app", "App change");
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(r.kinds()).toEqual(["release", "release", "deploy"]);
    });

    it("tests everything again when the release fails its quick checks with the docs", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const notes = r.branch("notes", { "docs/new.md": "x\n" });
      const docs = r.during("during-checks", [{ wt: notes, what: "Notes" }]);
      // The second quick run (the release's) finds a file that fails it, gone again afterwards.
      const script = join(r.base, "during-checks.mjs");
      writeFileSync(
        script,
        readFileSync(script, "utf8") +
          `writeFileSync(${JSON.stringify(join(r.base, "during-quick-checks.mjs"))}, 'process.kill(process.ppid, "SIGKILL")');\n`,
      );
      const release = await r.land(app, "app", "App change");
      expect(docs()[0]?.status, docs()[0]?.out).toBe(0);
      expect(release.status, release.stdout + release.stderr).toBe(0);
      expect(r.kinds()).toEqual([
        ...["release", "standard", "standard", "release", "deploy"],
      ]);
      const tested = r.calls()[3]!.split(" ")[1];
      const deployed = r.calls()[4]!.split(" ")[2];
      expect(gitIn(r.main, "rev-parse", `${deployed}^`)).toBe(tested);
    });

    it("recovers from an interrupted docs landing: main untouched, no lock left, and it lands again", async () => {
      const r = setup();
      const notes = r.branch("notes", { "docs/new.md": "x\n" });
      const before = r.mainAt();
      const mark = join(r.base, "checking");
      writeFileSync(
        join(r.base, "during-quick-checks.mjs"),
        `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(mark)}, ""); await new Promise((r) => setTimeout(r, 1500));`,
      );
      const stopped = r.start(notes, "none", "Notes");
      await expect.poll(() => existsSync(mark), { timeout: 20_000 }).toBe(true);
      stopped.child.kill("SIGKILL");
      await stopped.done;
      expect(r.mainAt()).toBe(before);
      expect(gitIn(notes, "status", "--porcelain")).toBe("");
      const again = await r.land(notes, "none", "Notes");
      expect(again.status, again.stdout + again.stderr).toBe(0);
      expect(r.show("main", "docs/new.md")).toBe("x");
      const third = await r.land(notes, "none", "Notes");
      expect(third.status).toBe(0);
      expect(third.stdout).toContain("nothing to land");
    });

    it("recovers from a release interrupted while it takes the docs in", async () => {
      const r = setup();
      const app = r.branch("app", APP);
      const notes = r.branch("notes", { "docs/new.md": "x\n" });
      const docs = r.during("during-checks", [{ wt: notes, what: "Notes" }]);
      const script = join(r.base, "during-checks.mjs");
      // LAND_PID: the landing that runs these checks.
      writeFileSync(
        script,
        readFileSync(script, "utf8") +
          `writeFileSync(${JSON.stringify(join(r.base, "during-quick-checks.mjs"))}, 'process.kill(Number(process.env.LAND_PID), "SIGKILL")');\n`,
      );
      const stopped = await r.land(app, "app", "App change");
      expect(stopped.status).not.toBe(0);
      expect(docs()[0]?.status, docs()[0]?.out).toBe(0);
      expect(r.mainAt()).toBe(docs()[0]?.main);
      expect(r.kinds()).not.toContain("deploy");
      expect(lockHeld(mainLock(r.shared))).toBe(false);

      const again = await r.land(app, "app", "App change");
      expect(again.status, again.stdout + again.stderr).toBe(0);
      expect(r.kinds().at(-1)).toBe("deploy");
      expect(r.show("main", "apps/web/src/a.ts")).toBe("export {};");
      expect(r.show("main", "docs/new.md")).toBe("x");
    });
  },
);
