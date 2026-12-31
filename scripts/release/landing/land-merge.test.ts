import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  combine,
  mergeOnto,
  resolveConflicts,
  rowWhen,
  tableValid,
} from "./land-merge.mjs";

const row = (when: string, what: string) =>
  `| ${when} | ${what} | app | \`aaaaaaaa\` + this row | app \`bbbbbbbb\` | Notes \\| piped |`;
const table = (rows: string[]) =>
  [
    "# Rollback plan",
    "",
    "## Deploys",
    "",
    "| When (UTC) | What | Part | New live | Roll back to | Data or coupling notes |",
    "|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");

describe("resolving HANDOFF.md and rollback rows", () => {
  it("reads a row's time, with or without a ~", () => {
    expect(rowWhen(row("21 Dec 02:30 UTC", "x"))).toEqual({
      month: 11,
      minutes: 21 * 1440 + 150,
    });
    expect(rowWhen("| 6 Dec ~19:00 | x |")).not.toBeNull();
    expect(rowWhen("Not a row")).toBeNull();
  });

  it("keeps both sides' rows, newest first, main's first on a tie", () => {
    const a = row("21 Dec 02:30 UTC", "main");
    const b = row("21 Dec 03:10 UTC", "branch");
    const c = row("21 Dec 02:30 UTC", "branch tie");
    expect(combine([a], [b, c], "docs/rollback.md")).toEqual([b, a, c]);
    // Across New Year January is newer.
    const jan = row("1 Jan 00:05 UTC", "new year");
    expect(combine([a], [jan], "docs/rollback.md")).toEqual([jan, a]);
  });

  it("keeps both sides of HANDOFF.md, main's first, a shared line once", () => {
    expect(
      combine(
        ["- Claude: page glow", "", "x"],
        ["- Codex: admin", "x"],
        "HANDOFF.md",
      ),
    ).toEqual(["- Claude: page glow", "", "x", "- Codex: admin"]);
  });

  it("resolves merge- and diff3-style markers and refuses broken ones", () => {
    const text = [
      "## Now",
      "<<<<<<< main",
      "- one",
      "||||||| base",
      "- old",
      "=======",
      "- two",
      ">>>>>>> branch",
      "end",
    ].join("\n");
    expect(resolveConflicts(text, "HANDOFF.md")).toBe(
      "## Now\n- one\n- two\nend",
    );
    expect(
      resolveConflicts("<<<<<<< a\nx\n=======\ny\n", "HANDOFF.md"),
    ).toBeNull();
  });

  it("checks the Deploys table: every row as wide as the header, one table", () => {
    expect(tableValid(table([row("21 Dec 02:30 UTC", "x")]))).toBe(true);
    expect(tableValid(table(["| 21 Dec 02:30 UTC | short |"]))).toBe(false);
    expect(
      tableValid(
        table([row("21 Dec 02:30 UTC", "x"), "", row("20 Dec 01:00 UTC", "y")]),
      ),
    ).toBe(false);
    expect(tableValid("# no table\n")).toBe(false);
  });

  it("accepts the real docs/rollback.md", () => {
    const real = readFileSync(
      join(import.meta.dirname, "../../../docs/rollback.md"),
      "utf8",
    );
    expect(tableValid(real)).toBe(true);
  });
});

describe("mergeOnto, in a scratch repository", () => {
  const made: string[] = [];
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), "pl-land-merge-"));
    made.push(dir);
    const git = (...args: string[]) =>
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
        { cwd: dir, encoding: "utf8" },
      ).trim();
    git("init", "-q", "-b", "main");
    // mergeOnto runs its own git here, and GitHub's machines have no author set.
    git("config", "user.name", "fixture");
    git("config", "user.email", "test@example.invalid");
    const commit = (files: Record<string, string>, msg: string) => {
      for (const [f, t] of Object.entries(files)) {
        execFileSync("mkdir", ["-p", join(dir, f, "..")]);
        writeFileSync(join(dir, f), t);
      }
      git("add", ...Object.keys(files));
      git("commit", "-qm", msg);
      return git("rev-parse", "HEAD");
    };
    return { dir, git, commit };
  };

  it("resolves conflicts only in HANDOFF.md and the rollback rows", () => {
    const r = repo();
    const start = r.commit(
      {
        "HANDOFF.md": "# Handoff\n\n## Who is on what\n\n- base\n",
        "docs/rollback.md": table([row("20 Dec 01:00 UTC", "old")]),
        "a.txt": "a\n",
      },
      "start",
    );
    r.git("checkout", "-qb", "feat");
    const feat = r.commit(
      {
        "HANDOFF.md": "# Handoff\n\n## Who is on what\n\n- feat\n",
        "docs/rollback.md": table([
          row("21 Dec 01:00 UTC", "feat"),
          row("20 Dec 01:00 UTC", "old"),
        ]),
        "b.txt": "b\n",
      },
      "feat",
    );
    r.git("checkout", "-q", "main");
    const main = r.commit(
      {
        "HANDOFF.md": "# Handoff\n\n## Who is on what\n\n- main\n",
        "docs/rollback.md": table([
          row("21 Dec 02:00 UTC", "main"),
          row("20 Dec 01:00 UTC", "old"),
        ]),
      },
      "main",
    );
    const m = mergeOnto(r.dir, main, feat, "Merge branch 'feat': x");
    expect("commit" in m && m.resolved.sort()).toEqual([
      "HANDOFF.md",
      "docs/rollback.md",
    ]);
    if (!("commit" in m)) return;
    expect(r.git("rev-parse", `${m.commit}^1`)).toBe(main);
    expect(r.git("show", `${m.commit}:HANDOFF.md`)).toContain("- main\n- feat");
    const rb = r.git("show", `${m.commit}:docs/rollback.md`);
    expect(tableValid(rb)).toBe(true);
    expect(rb.indexOf("| main |")).toBeLessThan(rb.indexOf("| feat |"));
    expect(r.git("show", `${m.commit}:b.txt`)).toBe("b");
    // The working tree and index are untouched.
    expect(r.git("status", "--porcelain")).toBe("");
    expect(start).toBeTruthy();

    // A real conflict elsewhere still stops it.
    r.git("checkout", "-qb", "clash", start);
    const clash = r.commit(
      { "a.txt": "clash\n", "HANDOFF.md": "x\n" },
      "clash",
    );
    r.git("checkout", "-q", "main");
    r.commit({ "a.txt": "main\n" }, "main a");
    const c = mergeOnto(r.dir, r.git("rev-parse", "main"), clash, "m");
    expect(c).toEqual({ conflict: expect.arrayContaining(["a.txt"]) });
    // Nothing new: nothing to land.
    expect(mergeOnto(r.dir, r.git("rev-parse", "main"), start, "m")).toEqual({
      nothing: true,
    });
  });
});
