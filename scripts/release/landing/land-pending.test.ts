import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { partIsLive, readPending, writePending } from "./land-pending.mjs";

const made: string[] = [];
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), "pl-pending-"));
  made.push(dir);
  return dir;
};
afterEach(() => {
  for (const d of made.splice(0))
    rmSync(d, { recursive: true, force: true, maxRetries: 5 });
});

const pending = (commit: string, parts: string[]) => ({
  commit,
  parts,
  what: "Work",
  notes: [],
  row: false,
});

describe("the record of work on main that isn't live", () => {
  it("counts only once its commit is on main, else what was waiting before it", () => {
    const dir = temp();
    expect(readPending(dir, () => true)).toBeNull();
    const old = pending("old", ["worker"]);
    writePending(dir, { ...pending("new", ["app", "worker"]), before: old });
    expect(readPending(dir, () => true)?.commit).toBe("new");
    expect(readPending(dir, (c) => c === "old")).toEqual(old);
    expect(readPending(dir, () => false)).toBeNull();
  });

  it("drops each part as it goes live, and itself with the last one", () => {
    const dir = temp();
    writePending(dir, pending("a", ["sandbox", "app"]));
    partIsLive(dir, "sandbox", () => false); // deployed from a commit without the work
    expect(readPending(dir, () => true)?.parts).toEqual(["sandbox", "app"]);
    partIsLive(dir, "sandbox", () => true);
    expect(readPending(dir, () => true)?.parts).toEqual(["app"]);
    partIsLive(dir, "app", () => true);
    expect(existsSync(join(dir, "land-pending.json"))).toBe(false);
    partIsLive(dir, "app", () => true);
  });
});

// The lock is macOS's lockf, or scripts/machine/lockf.mjs on Windows.
describe.runIf(["darwin", "win32"].includes(process.platform))(
  "a landing that stopped after main moved",
  { timeout: 60_000 },
  () => {
    // Branch feat is already the merge commit land makes, so this needs no `git merge-tree`. deploy.mjs is a
    // stub: it logs each call, kills the landing in its row step with CRASH, and fails a release with FAIL.
    const setup = (mainIsReleaseFolder = false) => {
      const base = temp();
      const main = join(base, "main");
      const wt = join(base, "wt");
      const log = join(base, "deploys.log");
      const git = (cwd: string, ...args: string[]) =>
        execFileSync(
          "git",
          [
            ...["-c", "user.name=fixture"],
            ...["-c", "user.email=test@example.invalid"],
            ...["-c", "commit.gpgSign=false"],
            ...args,
          ],
          { cwd, encoding: "utf8" },
        ).trim();
      mkdirSync(join(main, "scripts"), { recursive: true });
      git(base, "init", "-q", "-b", "main", main);
      writeFileSync(join(main, "scripts/checks.mjs"), "process.exit(0);\n");
      writeFileSync(
        join(main, "scripts/deploy.mjs"),
        `import { appendFileSync } from "node:fs";
const [step, parts, what] = process.argv.slice(2);
appendFileSync(${JSON.stringify(log)}, step === "row" ? \`row \${parts} \${what}\\n\` : \`release \${parts}\\n\`);
if (step === "row" && process.env.CRASH) process.kill(process.ppid, "SIGKILL");
if (step === "release" && process.env.FAIL) process.exit(1);
`,
      );
      copyFileSync(
        join(import.meta.dirname, "../../heavy.sh"),
        join(main, "scripts/heavy.sh"),
      );
      writeFileSync(join(main, ".gitattributes"), "* text=auto eol=lf\n");
      writeFileSync(join(main, ".gitignore"), ".env*\nnode_modules\n");
      const { packageManager } = JSON.parse(
        readFileSync(join(import.meta.dirname, "../../../package.json"), "utf8"),
      );
      writeFileSync(
        join(main, "package.json"),
        JSON.stringify({ private: true, packageManager }),
      );
      writeFileSync(
        join(main, "pnpm-lock.yaml"),
        // The real lockfile's first document pins pnpm itself; no dependencies after it.
        readFileSync(
          join(import.meta.dirname, "../../../pnpm-lock.yaml"),
          "utf8",
        ).split(/^(?=---$)/m)[0] +
          "---\nlockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n",
      );
      git(main, "add", ".");
      git(main, "update-index", "--chmod=+x", "scripts/heavy.sh");
      git(main, "commit", "-qm", "start");
      git(main, "worktree", "add", "-q", "-b", "feat", wt);
      if (mainIsReleaseFolder) {
        mkdirSync(join(main, "apps/web"), { recursive: true });
        writeFileSync(join(main, ".env"), "");
        writeFileSync(join(main, "apps/web/.env.local"), "");
      }
      /** One commit on feat, then feat as land would merge it onto main. */
      const work = (file: string) => {
        mkdirSync(join(wt, file, ".."), { recursive: true });
        writeFileSync(join(wt, file), "export {};\n");
        git(wt, "add", file);
        git(wt, "commit", "-qm", file);
        const tip = git(wt, "rev-parse", "HEAD");
        git(wt, "checkout", "-q", "--detach", "main");
        git(wt, "merge", "-q", "--no-ff", "-m", "Merge branch 'feat'", tip);
        git(wt, "checkout", "-q", "-B", "feat");
      };
      const land = (parts: string, what: string, env = {}) =>
        spawnSync(
          process.execPath,
          [join(import.meta.dirname, "../../land.mjs"), parts, what],
          {
            cwd: wt,
            encoding: "utf8",
            env: {
              ...process.env,
              PRACTICE_LAB_SHARED_DIR: join(base, "shared"),
              PRACTICE_LAB_HEAVY_HELD: "1",
              PL_LAND_HELD: "",
              PL_DEPLOY_DIR: mainIsReleaseFolder ? main : join(base, "none"),
              ...env,
            },
          },
        );
      const deploys = () => {
        const lines = readFileSync(log, "utf8").trim().split("\n");
        rmSync(log);
        return lines;
      };
      const logged = () =>
        readFileSync(join(base, "shared/land.jsonl"), "utf8")
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line));
      return { main, wt, git, work, land, deploys, log, logged };
    };

    it("is finished by landing again: the row and the deploy, not a false success", () => {
      const r = setup();
      r.work("apps/worker/src/app.ts");
      const stopped = r.land("worker", "Worker fix", { CRASH: "1" });
      expect(stopped.status).not.toBe(0);
      const head = r.git(r.wt, "rev-parse", "HEAD");
      expect(r.git(r.main, "rev-parse", "HEAD")).toBe(head);
      expect(r.deploys()).toEqual(["row worker Worker fix"]);

      const again = r.land("worker", "Worker fix");
      expect(again.stdout + again.stderr).toContain("isn't live yet");
      expect(again.status, again.stdout + again.stderr).toBe(0);
      expect(r.deploys()).toEqual(["row worker Worker fix", "release worker"]);
      // The push check looks for the commit main ends in, as landed and live.
      expect(r.logged()).toMatchObject([{ result: "live", commit: head }]);

      const third = r.land("worker", "Worker fix");
      expect(third.status).toBe(0);
      expect(third.stdout).toContain("nothing to land");
      expect(existsSync(r.log)).toBe(false);
    });

    it("keeps a failed deploy's parts for the next landing, without a second row", () => {
      const r = setup();
      r.work("apps/worker/src/app.ts");
      expect(r.land("worker", "Worker fix", { FAIL: "1" }).status).toBe(1);
      expect(r.deploys()).toEqual(["row worker Worker fix", "release worker"]);
      expect(r.land("worker", "Worker fix", { FAIL: "1" }).status).toBe(1);
      expect(r.deploys()).toEqual(["release worker"]);
      // Named, and not as live while it isn't.
      const head = r.git(r.main, "rev-parse", "HEAD");
      expect(r.logged()).toMatchObject([
        { result: "deploy-failed", commit: head },
        { result: "deploy-failed", commit: head },
      ]);

      r.work("apps/web/src/a.ts");
      const next = r.land("app", "App change");
      expect(next.status, next.stdout + next.stderr).toBe(0);
      expect(r.deploys()).toEqual([
        "row worker,app App change",
        "release worker,app",
      ]);
    });

    it("deploys from the main checkout itself when that is the release folder, leaving it on main", () => {
      const r = setup(true);
      r.work("apps/worker/src/app.ts");
      const live = r.land("worker", "Worker fix");
      expect(live.status, live.stdout + live.stderr).toBe(0);
      expect(r.git(r.main, "symbolic-ref", "--short", "HEAD")).toBe("main");
      expect(r.deploys()).toEqual(["row worker Worker fix", "release worker"]);
    });
  },
);
