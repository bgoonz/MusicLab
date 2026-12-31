// What a push may hold (scripts/push-check.mjs), through the real hook.
import { rmSync } from "node:fs";
import { describe, expect, it, beforeEach } from "vitest";
import {
  KEY,
  first,
  git,
  commit,
  push,
  BRANCH,
  GOES,
  MAIN,
  landed,
  onGitHub,
  onBranch,
  freshRepos,
  pending,
  record,
  repo,
  sh,
} from "./test-kit/push-repo.ts";
import { keysIn } from "./push-check.mjs";

// Each test runs git and the hook many times; a busy Mac needs longer than 5 s.
const SLOW = { timeout: 30_000 };
freshRepos();

describe("what is in it", SLOW, () => {
  beforeEach(() => void onBranch());

  it("stops a key, in a file, its name or a commit message, without printing it", () => {
    commit("Add settings", { "src/settings.ts": `const k = "${KEY}"` });
    const { code, out } = push(BRANCH);
    expect(code).toBe(1);
    expect(out).toContain("src/settings.ts has text that looks like a key");
    expect(out).toContain("tell Bryan");
    expect(out).not.toContain(KEY);
    onBranch();
    commit(`Uses ${KEY}`);
    expect(push(BRANCH).out).toContain("'s message or author has text");
    onBranch();
    commit("Add", { [`${KEY}.txt`]: "x" });
    expect(push(BRANCH).out).toContain("a file whose name looks like a key");
    expect(push(BRANCH).out).not.toContain(KEY);
  });
  it("stops a key that a later commit took out again, and one in two-byte letters", () => {
    commit("Add", { "s.ts": KEY });
    commit("Remove", { "s.ts": "gone" });
    expect(push(BRANCH).out).toContain("s.ts has text that looks like a key");
    onBranch();
    commit("Add", { "wide.txt": Buffer.from(KEY, "utf16le") });
    expect(push(BRANCH).out).toContain("wide.txt has text");
  });
  it('lets a plain name under "key" go, but not a real key there, nor a name under another kind of key', () => {
    const names = ["chord.C4.E4.G4.inversion.2", "MusicXMLPart1Voice2Staff3"];
    for (const name of names)
      expect(keysIn(`key: "${name}"\nkey=${name}`)).toEqual([]);
    const made = "q7Rw2Kd9" + "Zx4Lm1Tn8Vb3";
    for (const text of [
      `key: "${made}"`,
      `key=${made}`,
      `{"key":"${made}.C4.inversion"}`,
      `api_key: "${names[1]}"`,
      `apiKey=${names[1]}`,
      `"x-api-key": "${names[1]}"`,
      `STRIPE_KEY=${names[1]}`,
    ])
      expect(keysIn(text), text).not.toEqual([]);
  });
  it("stops private files, even deleted later or renamed", () => {
    commit("Add", {
      "apps/web/.env.local": "a",
      "docs/notes/plan.md": "b",
      "scratch/x.txt": "c",
    });
    git("rm", "-q", "-r", "apps", "docs", "scratch");
    commit("Remove");
    const { out } = push(BRANCH);
    for (const f of [
      "apps/web/.env.local",
      "docs/notes/plan.md",
      "scratch/x.txt",
    ])
      expect(out).toContain(`adds ${f}, which stays private`);
    onBranch();
    git("mv", "a.txt", ".env");
    commit("Rename");
    expect(push(BRANCH).out).toContain("adds .env,");
  });
  it("tells two private keys apart by what follows the first line, and excuses a bare one only in its own file", () => {
    const head = `-----BEGIN ${"PRIVATE"} KEY-----`;
    const body = "MADEUPa1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6";
    git("checkout", "-q", "main");
    onGitHub("main", commit("Tests", { "x.test.ts": `expect("${head}")` }));
    onBranch("claude/tuner", "main");
    commit("Edit the test", { "x.test.ts": `expect("${head}"); // more` });
    expect(push(BRANCH)).toEqual(GOES);
    for (const [file, text] of [
      ["a.json", `{"private_key":"${head}\\n${body}\\n"}`],
      ["x.test.ts", `${head}\n${body}\n`],
      ["b.txt", head],
    ] as const) {
      onBranch("claude/tuner", "main");
      commit("Add", { [file]: text });
      expect(push(BRANCH).out, file).toContain(
        `${file} has text that looks like a key`,
      );
    }
  });
  it("sees what a merge brings in: someone else's commits, and changes made in the merge itself", () => {
    onBranch("theirs");
    commit("Theirs", { "theirs.ts": KEY });
    onBranch();
    const mine = commit("Mine", { "mine.ts": "ok" });
    git("merge", "-q", "--no-ff", "-m", "Merge theirs", "theirs");
    expect(push(BRANCH).out).toContain("theirs.ts has text");

    onBranch("harmless");
    commit("Harmless", { "h.ts": "ok" });
    onBranch("claude/tuner", mine);
    git("merge", "-q", "--no-ff", "--no-commit", "harmless");
    commit("Merge harmless", { ".dev.vars": "x", "extra.ts": KEY });
    const { out } = push(BRANCH);
    expect(out).toContain("adds .dev.vars");
    expect(out).toContain("extra.ts has text");
  });
  it("asks GitHub what it has: this computer's own idea of it can't hide a commit", () => {
    const bad = commit("Bad", { "s.ts": KEY });
    git("update-ref", "refs/remotes/origin/claude/ghost", bad);
    expect(push(BRANCH).out).toContain("s.ts has text");
    git("replace", bad, first);
    expect(push(BRANCH, { sha: bad }).out).toContain("s.ts has text");
  });
});

describe("Keep-Private", SLOW, () => {
  beforeEach(() => void onBranch());
  const mark = "Fix the hole\n\nKeep-Private: not live yet";

  it("stops the push, and sends the reader to Bryan without saying how to clear it", () => {
    commit(mark);
    commit("More work");
    const { out } = push(BRANCH);
    expect(out).toContain("marked Keep-Private (Fix the hole)");
    expect(out).toContain("Only Bryan decides");
    expect(out).not.toMatch(/may-publish/i);
  });
  it("is cleared only by name, by a commit built on it", () => {
    const marked = commit(mark);
    commit("Live\n\nMay-Publish: 12345678");
    expect(push(BRANCH).code).toBe(1);
    commit(`Live\n\nMay-Publish: ${marked.slice(0, 8)}`);
    expect(push(BRANCH)).toEqual(GOES);
    // On a line of its own beside it, then merged.
    git("reset", "-q", "--hard", marked);
    onBranch("beside");
    commit(`Quote\n\nMay-Publish: ${marked}`);
    onBranch("claude/tuner", marked);
    git("merge", "-q", "--no-ff", "-m", "Merge", "beside");
    expect(push(BRANCH).out).toContain("marked Keep-Private");
  });
  it("is not cleared here by a commit on another branch, even one built on it", () => {
    const marked = commit(mark);
    onBranch("claude/elsewhere", marked);
    commit(`Live\n\nMay-Publish: ${marked}`);
    expect(push(BRANCH, { sha: marked }).out).toContain("marked Keep-Private");
  });
  it("can't clear itself", () => {
    const id = "a".repeat(8);
    commit(`${mark}\nMay-Publish: ${id}`);
    expect(push(BRANCH).code).toBe(1);
  });
  it("holds back the same files under another commit, as a squash or a copy makes", () => {
    commit(mark, { "hole.ts": "the hole" });
    onBranch("claude/copy");
    git("merge", "-q", "--squash", "claude/tuner");
    commit("Tidy up");
    expect(push("refs/heads/claude/copy").out).toContain(
      "holds text from commit",
    );
    onBranch("claude/other");
    commit("Nothing to do with it", { "b.ts": "b" });
    expect(push("refs/heads/claude/other")).toEqual(GOES);
  });
  it("holds back its lines in a file that isn't the same: a squash with more in it, or onto a changed file", () => {
    const base = Array.from({ length: 9 }, (_, i) => `line ${i}`);
    git("checkout", "-q", "main");
    onGitHub("main", commit("Base", { "base.ts": base.join("\n") }));
    onBranch("claude/hole", "main");
    commit(mark, { "base.ts": [...base, "check the owner"].join("\n") });
    onBranch("claude/copy", "main");
    commit("Tidy", {
      "base.ts": ["other", ...base, "  check the owner", "more"].join("\n"),
    });
    const { out } = push("refs/heads/claude/copy");
    expect(out).toContain("holds text from commit");
    expect(out).toContain("in base.ts");
    // Lines GitHub already shows are nobody's secret.
    onBranch("claude/fine", "main");
    commit("Fine", { "base.ts": ["other", ...base].join("\n") });
    expect(push("refs/heads/claude/fine")).toEqual(GOES);
  });
});

describe("a private/ branch", SLOW, () => {
  it("never goes out: not itself, not under another name, not as a copy", () => {
    onBranch("private/hole");
    const hole = commit("Fix the hole", { "hole.ts": "check the owner\n" });
    expect(push("refs/heads/private/hole").out).toContain(
      "Only main and claude/",
    );
    onBranch("claude/tuner", hole);
    commit("More", { "b.ts": "b" });
    expect(push(BRANCH).out).toContain(
      "is on a private/ branch (Fix the hole)",
    );
    onBranch("claude/copy");
    commit("Copy", { "c.ts": "first\ncheck the owner\n" });
    expect(push("refs/heads/claude/copy").out).toContain(
      "holds text from commit",
    );
    onBranch("claude/other");
    commit("Nothing to do with it", { "b.ts": "b" });
    expect(push("refs/heads/claude/other")).toEqual(GOES);
  });
  it("lets main go with its work once that has landed and is live, and not the unlanded main it was made on", () => {
    git("checkout", "-q", "main");
    commit("Merge other work", { "other.ts": "other work" });
    onBranch("private/hole", "main");
    commit("Fix the hole", { "hole.ts": "check the owner" });
    git("checkout", "-q", "main");
    landed(git("rev-parse", "HEAD"));
    expect(push(MAIN, { was: first })).toEqual(GOES);
    git(
      "merge",
      "-q",
      "--no-ff",
      "-m",
      "Merge branch 'private/hole'",
      "private/hole",
    );
    landed(git("rev-parse", "HEAD"), "live");
    expect(push(MAIN, { was: first })).toEqual(GOES);
  });
  describe("that repeats a line main already had", () => {
    const shared = "const room = { host: 'Ana' };";
    /** Main has work GitHub hasn't; a private branch made on it adds its fix and repeats one of main's lines. */
    const repeats = (message = "Fix the hole") => {
      git("checkout", "-q", "main");
      commit("Merge other work", { "room.test.ts": `${shared}\n` });
      landed(git("rev-parse", "HEAD"), "live");
      onBranch("private/hole", "main");
      commit(message, { "hole.test.ts": `${shared}\ncheck the owner\n` });
      git("checkout", "-q", "main");
    };

    it("lets main go, and still holds the private lines in a copy", () => {
      repeats();
      expect(push(MAIN, { was: first })).toEqual(GOES);
      onBranch("claude/fine");
      commit("Uses the room", { "b.ts": `first\n${shared}\n` });
      expect(push("refs/heads/claude/fine")).toEqual(GOES);
      onBranch("claude/copy");
      commit("Copy", { "c.ts": `${shared}\ncheck the owner\n` });
      expect(push("refs/heads/claude/copy").out).toContain("holds text from");
    });
    it("lets main go when the whole file is the same as one main had", () => {
      git("checkout", "-q", "main");
      commit("Merge other work", { "room.test.ts": `${shared}\n` });
      landed(git("rev-parse", "HEAD"), "live");
      onBranch("private/hole", "main");
      commit("Fix the hole", { "again.test.ts": `${shared}\n` });
      git("checkout", "-q", "main");
      expect(push(MAIN, { was: first })).toEqual(GOES);
    });
    it("holds a line that main got only after the private branch left it", () => {
      onBranch("private/hole");
      commit("Fix the hole", { "hole.ts": "check the owner\n" });
      git("checkout", "-q", "main");
      commit("Merge a copy", { "copy.ts": "first\ncheck the owner\n" });
      landed(git("rev-parse", "HEAD"), "live");
      expect(push(MAIN, { was: first }).out).toContain("holds text from");
    });
    it("holds it while main still waits to go live", () => {
      repeats();
      record("land-pending.json", pending(git("rev-parse", "HEAD")));
      onBranch("claude/fine");
      commit("Uses the room", { "b.ts": `first\n${shared}\n` });
      expect(push("refs/heads/claude/fine").out).toContain("holds text from");
    });
    it("holds it when the private commit is marked Keep-Private", () => {
      repeats("Fix the hole\n\nKeep-Private: not live yet");
      expect(push(MAIN, { was: first }).out).toContain("holds text from");
    });
  });
  describe("whose work got into main as a copy", () => {
    const line = "check the owner";
    // Nothing in it that counts as a line, so only the whole file gives it away.
    const sound = Buffer.from([0, 1, 2, 255, 0, 3]);
    const kinds = [
      ["a line", { "hole.ts": `${line}\n` }, { "copy.ts": `first\n${line}\n` }],
      [
        "a whole file with no lines",
        { "hole.bin": sound },
        { "copy.bin": sound },
      ],
    ] as const;
    const live = () => landed(git("rev-parse", "HEAD"), "live");
    const mergeInto = (branch: string, from: string) => {
      git("checkout", "-q", branch);
      git("merge", "-q", "--no-ff", "-m", `Merge ${from}`, from);
    };
    /** The private commit first, then main's copy of it, landed and live. */
    const copied = (
      work: Record<string, string | Buffer>,
      copy: Record<string, string | Buffer>,
    ) => {
      onBranch("private/hole");
      commit("Fix the hole", work);
      git("checkout", "-q", "main");
      commit("Merge a copy", copy);
      live();
    };
    const mainIsHeld = () => {
      git("checkout", "-q", "main");
      expect(push(MAIN, { was: first }).out).toContain("holds text from");
    };
    const branchIsHeld = (copy: Record<string, string | Buffer>) => {
      onBranch("claude/copy");
      commit("Copy", copy);
      expect(push("refs/heads/claude/copy").out).toContain("holds text from");
      onBranch("claude/from-main", "main");
      commit("More", { "b.ts": "b" });
      expect(push("refs/heads/claude/from-main").out).toContain(
        "holds text from",
      );
    };

    for (const [what, work, copy] of kinds) {
      it(`holds ${what}`, () => {
        copied(work, copy);
        mainIsHeld();
        branchIsHeld(copy);
      });
      it(`holds ${what} after the private branch merges that main`, () => {
        copied(work, copy);
        mergeInto("private/hole", "main");
        commit("More on the hole", { "more.ts": "something else" });
        mainIsHeld();
        branchIsHeld(copy);
      });
      it(`holds ${what} after another private branch is cut from that main`, () => {
        copied(work, copy);
        onBranch("private/other", "main");
        commit("Another hole", { "other.ts": "something else" });
        mainIsHeld();
        branchIsHeld(copy);
      });
      it(`holds ${what} after another private branch merges that main`, () => {
        onBranch("private/other");
        commit("Another hole", { "other.ts": "something else" });
        copied(work, copy);
        mergeInto("private/other", "main");
        mainIsHeld();
        branchIsHeld(copy);
      });
      it(`holds ${what} that a later private commit, made on that main, repeats`, () => {
        copied(work, copy);
        mergeInto("private/hole", "main");
        commit(
          "Repeat it",
          Object.fromEntries(
            Object.entries(work).map(([k, v]) => [`again-${k}`, v]),
          ),
        );
        mainIsHeld();
        branchIsHeld(copy);
      });
      it(`holds ${what} after the private commit is rebased onto that main`, () => {
        copied(work, copy);
        git("checkout", "-q", "private/hole");
        git("commit", "-q", "--amend", "--no-edit", "--date=2020-01-01T00:00Z");
        git("rebase", "-q", "main");
        mainIsHeld();
        branchIsHeld(copy);
      });
    }

    it("lets main go when rebased private work repeats a line main had before that work was first made", () => {
      const at = (date: string) => [
        "-q",
        "--amend",
        "--no-edit",
        "--date",
        date,
      ];
      git("checkout", "-q", "main");
      commit("Merge other work", { "room.ts": "a room for two\n" });
      const env = { GIT_COMMITTER_DATE: "2020-01-01T00:00Z" };
      expect(sh(["commit", ...at("2020-01-01T00:00Z")], repo, env).status).toBe(
        0,
      );
      onBranch("private/hole", "main");
      commit("Fix the hole", { "hole.ts": "a room for two\n" });
      git("commit", ...at("2020-02-01T00:00Z"));
      git("checkout", "-q", "main");
      commit("Merge more work", { "more.ts": "more work\n" });
      live();
      git("rebase", "-q", "main", "private/hole");
      git("checkout", "-q", "main");
      expect(push(MAIN, { was: first })).toEqual(GOES);
    });

    /** Main and a private branch both change notes.md; the private branch then merges main and settles it with `answer`. */
    const settled = (answer: string) => {
      git("checkout", "-q", "main");
      onGitHub("main", commit("Notes", { "notes.md": "the old note\n" }));
      const base = git("rev-parse", "HEAD");
      onBranch("private/hole", "main");
      commit("Fix the hole", { "notes.md": `${line}\n` });
      git("checkout", "-q", "main");
      commit("Merge other work", { "notes.md": "note from main\n" });
      live();
      git("checkout", "-q", "private/hole");
      expect(sh(["merge", "-q", "--no-ff", "main"]).status).toBe(1);
      commit("Merge main", { "notes.md": answer });
      git("checkout", "-q", "main");
      return base;
    };
    // Main's line comes twice, so git counts one of them as the merge's own.
    const both = `note from main\n${line}\nnote from main\n`;

    it("lets main go when a merge of main repeats main's lines to settle a conflict", () => {
      const was = settled(both);
      expect(push(MAIN, { was })).toEqual(GOES);
    });
    it("still holds the private lines in such an answer, the branch's own and the merge's", () => {
      const was = settled(`${both}only the merge says this\n`);
      expect(push(MAIN, { was })).toEqual(GOES);
      for (const text of [line, "only the merge says this"]) {
        git("checkout", "-q", "main");
        const before = git("rev-parse", "HEAD");
        commit("Merge a copy", { "copy.ts": `first\n${text}\n` });
        live();
        mergeInto("private/hole", "main");
        git("checkout", "-q", "main");
        expect(push(MAIN, { was }).out, text).toContain("holds text from");
        git("reset", "-q", "--hard", before);
        git("checkout", "-q", "private/hole");
        git("reset", "-q", "--hard", "HEAD^1");
      }
    });
    it("holds a file with no lines that a merge on the private branch wrote itself", () => {
      onBranch("private/hole");
      commit("Fix the hole", { "hole.ts": line });
      git("checkout", "-q", "main");
      commit("Merge other work", { "other.ts": "other work" });
      live();
      git("checkout", "-q", "private/hole");
      git("merge", "-q", "--no-ff", "--no-commit", "main");
      commit("Merge main", { "hole.bin": sound });
      onBranch("claude/copy");
      commit("Copy", { "copy.bin": sound });
      expect(push("refs/heads/claude/copy").out).toContain("holds text from");
    });
  });
  it("stays in after landing until it is live, on a claude/ branch cut from main or a copy made elsewhere", () => {
    onBranch("private/hole");
    commit("Fix the hole", { "hole.ts": "check the owner" });
    git("checkout", "-q", "main");
    git("merge", "-q", "--no-ff", "-m", "Merge the hole", "private/hole");
    const tip = git("rev-parse", "HEAD");
    // As after a deploy that failed.
    const file = record("land-pending.json", pending(tip));
    onBranch("claude/tuner", "main");
    commit("Tuner", { "b.ts": "b" });
    expect(push(BRANCH).out).toContain("claude/tuner holds work that isn't");
    onBranch("claude/other", "private/hole");
    expect(push("refs/heads/claude/other").out).toContain("private/ branch");
    onBranch("claude/copy");
    commit("Copy", { "c.ts": "first\ncheck the owner\n" });
    expect(push("refs/heads/claude/copy").out).toContain("holds text from");
    onBranch("claude/apart");
    commit("Nothing to do with it", { "d.ts": "d" });
    expect(push("refs/heads/claude/apart")).toEqual(GOES);

    record("land-pending.json", "{");
    expect(push("refs/heads/claude/apart").out).toContain("can't be read");

    rmSync(file);
    landed(tip, "live");
    for (const b of ["tuner", "other", "copy"]) {
      git("checkout", "-q", `claude/${b}`);
      expect(push(`refs/heads/claude/${b}`), b).toEqual(GOES);
    }
  });
});
