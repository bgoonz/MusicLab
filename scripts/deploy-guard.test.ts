import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  acquireLock,
  commitFromMarker,
  evaluate,
  gitFacts,
  lockPath,
  markerUrl,
  parseArgs,
  readLock,
  releaseLock,
} from "./deploy-guard.mjs";

const HEAD = "1111111aaaaaaa";
const base = {
  part: "app",
  head: HEAD,
  dirty: [] as string[],
  headOnMain: true,
  rollback: null as string | null,
  allowUnknownLive: false,
};
const live = (commit: string | null, error?: string) =>
  error ? { commit, error } : { commit };

describe("evaluate", () => {
  it("passes when the live commit is an ancestor of HEAD and HEAD is on main", () => {
    const result = evaluate({
      ...base,
      live: live("abc1234"),
      liveKnown: true,
      liveIsAncestor: true,
      lost: [],
    });
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("refuses when the live commit isn't an ancestor, listing what would be lost", () => {
    const lost = ["e92390f Every dialog is a Modal", "7850e8c Community print"];
    const result = evaluate({
      ...base,
      live: live("e92390f"),
      liveKnown: true,
      liveIsAncestor: false,
      lost,
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("Live app is e92390f");
    expect(result.errors[0]).toContain("remove 2 commit(s)");
    expect(result.errors[0]).toContain("e92390f Every dialog is a Modal");
    expect(result.errors[0]).toContain("7850e8c Community print");
    expect(result.errors[0]).toContain("Merge main");
  });

  it("refuses a live commit this repository doesn't have", () => {
    const result = evaluate({
      ...base,
      live: live("deadbee"),
      liveKnown: false,
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain(
      "isn't in this repository, even after git fetch",
    );
  });

  it("refuses uncommitted changes to tracked files", () => {
    const result = evaluate({
      ...base,
      dirty: [" M apps/web/src/app/App.tsx"],
      live: live("abc1234"),
      liveKnown: true,
      liveIsAncestor: true,
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("Uncommitted changes");
    expect(result.errors[0]).toContain("apps/web/src/app/App.tsx");
  });

  it("refuses a HEAD that isn't on main", () => {
    const result = evaluate({
      ...base,
      headOnMain: false,
      live: live("abc1234"),
      liveKnown: true,
      liveIsAncestor: true,
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]).toContain("isn't on main");
  });

  it("refuses an unreadable live marker unless --allow-unknown-live", () => {
    const facts = {
      ...base,
      part: "sandbox",
      live: live(null, "https://x/deploy-meta.json answered 404"),
    };
    const refused = evaluate(facts);
    expect(refused.ok).toBe(false);
    expect(refused.errors[0]).toContain("--allow-unknown-live");
    const allowed = evaluate({ ...facts, allowUnknownLive: true });
    expect(allowed.ok).toBe(true);
    expect(allowed.warnings[0]).toContain("--allow-unknown-live");
  });

  it("--rollback skips the ancestry and on-main checks, loudly, but not the clean check", () => {
    const facts = {
      ...base,
      headOnMain: false,
      live: live("e92390f"),
      liveKnown: true,
      liveIsAncestor: false,
      lost: ["e92390f x"],
      rollback: "modals broke sign-in",
    };
    const result = evaluate(facts);
    expect(result.ok).toBe(true);
    expect(result.warnings[0]).toContain("ROLLBACK");
    expect(result.warnings[0]).toContain("modals broke sign-in");
    expect(evaluate({ ...facts, dirty: [" M x"] }).ok).toBe(false);
  });

  it("rules skip the ancestry check but still need main and a clean tree", () => {
    expect(evaluate({ ...base, part: "rules" }).ok).toBe(true);
    expect(evaluate({ ...base, part: "rules", headOnMain: false }).ok).toBe(
      false,
    );
  });
});

describe("parseArgs", () => {
  it("reads the part and options", () => {
    expect(parseArgs(["app", "--check"])).toMatchObject({
      part: "app",
      check: true,
    });
    expect(
      parseArgs(["app", "--rollback", "back to 98b74c7", "--who", "Codex"]),
    ).toMatchObject({ rollback: "back to 98b74c7", who: "Codex" });
    expect(parseArgs(["worker", "--rollback=bad build"])).toMatchObject({
      rollback: "bad build",
    });
    expect(
      parseArgs(["sandbox", "--allow-unknown-live"]).allowUnknownLive,
    ).toBe(true);
  });
  it("refuses a rollback without a reason, unknown parts and options", () => {
    expect(parseArgs(["app", "--rollback"]).error).toContain("needs a reason");
    expect(parseArgs(["app", "--rollback", "--check"]).error).toContain(
      "needs a reason",
    );
    expect(parseArgs(["web"]).error).toContain("Name a part");
    expect(parseArgs(["all"]).error).toContain("Name a part");
    expect(parseArgs(["all", "--check"]).error).toBeUndefined();
    expect(parseArgs(["app", "--force"]).error).toContain("Unknown option");
  });
});

describe("markers", () => {
  it("reads a commit and builds each part's URL", () => {
    expect(commitFromMarker({ commit: "98b74c7", deployedAt: "x" })).toBe(
      "98b74c7",
    );
    expect(commitFromMarker({ commit: null })).toBeNull();
    expect(commitFromMarker("nope")).toBeNull();
    const config = {
      siteUrl: "https://site",
      sandboxOrigin: "https://sb/",
      freeApi: "https://api",
    };
    expect(markerUrl("app", config)).toBe("https://site/deploy-meta.json");
    expect(markerUrl("sandbox", config)).toBe("https://sb/deploy-meta.json");
    expect(markerUrl("worker", config)).toBe("https://api/deploy-meta");
  });
});

describe("lock", () => {
  const dirs: string[] = [];
  const tempDir = () => {
    const dir = mkdtempSync(join(tmpdir(), "deploy-lock-"));
    dirs.push(dir);
    return dir;
  };
  afterEach(() => {
    for (const dir of dirs.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });
  const info = (pid: number) => ({
    pid,
    part: "app",
    commit: HEAD,
    startedAt: "2026-12-06T20:00:00Z",
    who: "test",
  });

  it("takes a free lock and releases only its own", () => {
    const path = lockPath(tempDir(), "app");
    expect(acquireLock(path, info(100), () => true)).toEqual({ ok: true });
    expect(releaseLock(path, 999)).toBe(false);
    expect(existsSync(path)).toBe(true);
    expect(releaseLock(path, 100)).toBe(true);
    expect(existsSync(path)).toBe(false);
  });

  it("refuses while a live pid holds it", () => {
    const path = lockPath(tempDir(), "sandbox");
    acquireLock(path, info(100), () => true);
    const second = acquireLock(path, info(200), (pid) => pid === 100);
    expect(second).toMatchObject({
      ok: false,
      holder: { pid: 100, who: "test" },
    });
    expect(JSON.parse(readFileSync(path, "utf8")).pid).toBe(100);
  });

  it("takes over a stale lock whose pid is gone", () => {
    const path = lockPath(tempDir(), "worker");
    acquireLock(path, info(100), () => true);
    expect(readLock(path, () => false).state).toBe("stale");
    const second = acquireLock(path, info(200), () => false);
    expect(second).toMatchObject({ ok: true, tookOver: { pid: 100 } });
    expect(JSON.parse(readFileSync(path, "utf8")).pid).toBe(200);
  });

  it("treats a corrupt lock file as stale", () => {
    const path = lockPath(tempDir(), "rules");
    writeFileSync(path, "{half");
    expect(acquireLock(path, info(300), () => true)).toMatchObject({
      ok: true,
      tookOver: null,
    });
  });

  it("sees this process as alive with the real check", () => {
    const path = lockPath(tempDir(), "app");
    acquireLock(path, info(process.pid));
    expect(acquireLock(path, info(process.pid + 1))).toMatchObject({
      ok: false,
    });
  });
});

describe("gitFacts on a real repository", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), "deploy-git-"));
    dirs.push(dir);
    const g = (...args: string[]) =>
      execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
    g("init", "-q", "-b", "main");
    g("config", "user.email", "t@example.com");
    g("config", "user.name", "t");
    const commit = (name: string) => {
      writeFileSync(join(dir, name), name);
      g("add", name);
      g("commit", "-qm", name);
      return g("rev-parse", "HEAD");
    };
    return { dir, g, commit };
  };

  it("finds live in HEAD, a dropped live commit, a side branch and a dirty tree", () => {
    const { dir, g, commit } = repo();
    const first = commit("a");
    const second = commit("b");
    expect(gitFacts(dir, first)).toMatchObject({
      headOnMain: true,
      liveKnown: true,
      liveIsAncestor: true,
      dirty: [],
    });

    // An older commit, as the Community-picture deploy was: live `second` would be lost.
    g("checkout", "-q", "--detach", first);
    const older = gitFacts(dir, second);
    expect(older).toMatchObject({ headOnMain: true, liveIsAncestor: false });
    expect(older.lost).toHaveLength(1);
    expect(older.lost?.[0]).toContain("b");

    // A branch that isn't merged into main.
    g("checkout", "-q", "-b", "side");
    commit("c");
    expect(gitFacts(dir, first).headOnMain).toBe(false);

    writeFileSync(join(dir, "a"), "changed");
    writeFileSync(join(dir, "untracked"), "x");
    expect(gitFacts(dir, null).dirty).toEqual([" M a"]);
  });

  it("fetches once when the live commit is unknown", () => {
    const { dir, commit } = repo();
    commit("a");
    let fetched = 0;
    const facts = gitFacts(dir, "0123456789abcdef0123456789abcdef01234567", {
      fetch: () => fetched++,
    });
    expect(fetched).toBe(1);
    expect(facts.liveKnown).toBe(false);
  });
});
