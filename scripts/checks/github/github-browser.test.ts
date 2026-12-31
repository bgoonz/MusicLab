import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  annotation,
  deal,
  exitCode,
  groupOf,
  listLine,
  MOST_SHARES,
  setAside,
  sharesFor,
  specGroups,
  split,
  stateOf,
  summary,
  timeKey,
  verdict,
} from "./github-browser.mjs";

describe("the kinds of browser spec", () => {
  it("keeps WebKit, sound, clock and microphone specs apart, and says why", () => {
    expect(groupOf('test.use({ browserName: "webkit" })').group).toBe("webkit");
    // WebKit wins: it never goes to Linux, whatever else the file has.
    expect(
      groupOf('test.use({ browserName: "webkit" }); lab.sound.click()').group,
    ).toBe("webkit");
    expect(groupOf("new AudioContext()")).toEqual({
      group: "sound",
      why: "AudioContext",
    });
    expect(groupOf("lab.clock.start()").group).toBe("sound");
    expect(groupOf("// the fake microphone strums").group).toBe("sound");
    expect(groupOf('page.goto("/settings")')).toEqual({ group: "plain" });
  });

  it("sorts the real specs: the looper and the timing benches never count as plain", () => {
    const specs = specGroups();
    expect(new Set(specs.map((s) => s.group))).toEqual(
      new Set(["webkit", "sound", "plain"]),
    );
    const plain = specs.filter((s) => s.group === "plain").map((s) => s.name);
    expect(
      plain.filter((n) => /looper|timing|listen|metronome\.|clock/.test(n)),
    ).toEqual([]);
  });
});

describe("dealing the tests out", () => {
  it("gives every test to exactly one share, longest first", () => {
    const tests = [2, 9, 1, 4, 5, 3].map((seconds, id) => ({ id, seconds }));
    const shares = deal(tests, 2);
    expect(
      shares
        .flat()
        .map((t) => t.id)
        .sort(),
    ).toEqual([0, 1, 2, 3, 4, 5]);
    expect(shares.map((s) => s.reduce((sum, t) => sum + t.seconds, 0))).toEqual(
      [12, 12],
    );
    expect(deal(tests, 2)).toEqual(shares);
  });

  it("names a test as the times file and Playwright's test list do", () => {
    const name = "a.spec.ts:12 › the drone › plays › on [main]";
    expect(timeKey(name)).toBe("a.spec.ts › the drone › plays › on");
    // Times and limits know a spec by its file name, so one that moves keeps its own.
    expect(timeKey(`tools/looper/${name}`)).toBe(timeKey(name));
    expect(listLine(name)).toBe(
      "[main] › a.spec.ts:12 › the drone › plays › on",
    );
    // A describe with no title: Playwright leaves it out, and would skip the test without a word.
    expect(listLine("a.spec.ts:3 ›  › opens [main]")).toBe(
      "[main] › a.spec.ts:3 › opens",
    );
  });

  it("can pick every test: no title has a › in it", () => {
    const titled = specGroups().filter((s) =>
      /\b(?:test|describe)\(\s*["'`][^"'`\n]*›/.test(
        readFileSync(join(import.meta.dirname, "../../../tests/e2e", s.name), "utf8"),
      ),
    );
    expect(titled.map((s) => s.name)).toEqual([]);
  });

  it("knows its slow tests by spec files that exist", () => {
    const times = JSON.parse(
      readFileSync(
        join(import.meta.dirname, "github-browser-times.json"),
        "utf8",
      ),
    ) as Record<string, number>;
    const names = new Set(specGroups().map((s) => basename(s.name)));
    expect(
      Object.keys(times).filter((k) => !names.has(k.split(" › ")[0]!)),
    ).toEqual([]);
  });
});

describe("the run page's summary", () => {
  const base = {
    title: "plain, share 1 of 3",
    seconds: 95,
    ran: 90,
    skipped: 2,
    failed: [] as string[],
    flaky: [] as string[],
    why: undefined as string | undefined,
    errors: new Map([["a.spec.ts:1 › x [main]", "Timed out\nline 2"]]),
  };
  it("shows a pass in one line, and a failure with its error", () => {
    expect(summary(base)).toContain("✅ plain, share 1 of 3");
    const text = summary({ ...base, failed: ["a.spec.ts:1 › x [main]"] });
    expect(text).toContain("❌");
    expect(text).toContain("Timed out");
  });
  it("never shows a pass when the share itself went wrong", () => {
    expect(
      summary({ ...base, why: "89 tests ran, not the 90 dealt" }),
    ).toContain("❌");
  });
});

const read = (path: string) =>
  readFileSync(join(import.meta.dirname, "../../..", path), "utf8");

describe("what a branch runs on GitHub", () => {
  const specs = new Map([
    ["tests/e2e/pricing.spec.ts", 'page.goto("/pricing")'],
    ["tests/e2e/looper-webkit.spec.ts", 'test.use({ browserName: "webkit" })'],
    ["tests/e2e/looper.spec.ts", "looper"],
  ]);
  it("runs what the change reaches and leaves WebKit for the Mac", () => {
    expect(split({ changed: ["templates/looper.html"], specs })).toMatchObject({
      broad: [],
      specs: ["tests/e2e/looper.spec.ts"],
      webkit: ["tests/e2e/looper-webkit.spec.ts"],
    });
    expect(split({ changed: ["docs/rules.md"], specs })).toMatchObject({
      specs: [],
      webkit: [],
      unmatched: [],
    });
  });
  it("runs everything for a change that reaches every page", () => {
    const all = split({
      changed: ["apps/web/src/global.css", "apps/web/src/zzzz.ts"],
      specs,
    });
    expect(all.specs).toHaveLength(2);
    expect(all.webkit).toHaveLength(1);
    expect(all.unmatched).toEqual([]);
  });
  it("sets aside the tests GitHub can't judge, with why", () => {
    const tests = [
      { name: "a.spec.ts:3 › claps [main]", seconds: 5 },
      { name: "a.spec.ts:9 › opens [main]", seconds: 5 },
    ];
    expect(setAside(tests, { "a.spec.ts › claps": "too slow" })).toEqual({
      here: [tests[1]],
      limits: [{ name: "a.spec.ts:3 › claps [main]", why: "too slow" }],
    });
  });
  it("sets a whole spec aside by its name, and only that spec", () => {
    const tests = [
      { name: "looper.spec.ts:3 › a › plays [main]", seconds: 5 },
      { name: "looper-other.spec.ts:9 › opens [main]", seconds: 5 },
    ];
    expect(setAside(tests, { "looper.spec.ts": "too slow" })).toEqual({
      here: [tests[1]],
      limits: [{ name: tests[0]?.name, why: "too slow" }],
    });
  });
  it("names a whole spec left for the Mac once, with how many tests", () => {
    const limits = [3, 5].map((line) => ({
      name: `a.spec.ts:${line} › plays ${line} [main]`,
      why: "too slow",
    }));
    const { text } = verdict(
      {
        changed: 1,
        broad: [],
        unmatched: [],
        specs: [],
        webkit: [],
        tests: 0,
        limits,
      },
      {},
      0,
    );
    expect(text).toContain("  - a.spec.ts, 2 tests (too slow)");
    expect(text).not.toContain("plays 3");
  });
  it("has no answer, and doesn't call it a failure, for a commit this computer doesn't know", () => {
    const r = spawnSync(
      "node",
      ["scripts/checks/github/github-browser.mjs", "answer", "claude/never-made"],
      { cwd: join(import.meta.dirname, "../../.."), encoding: "utf8" },
    );
    expect(r.status).toBe(2);
    expect(r.stdout).toContain("Run git fetch");
  });
  it("lists only tests that exist, so a renamed one runs again", () => {
    const limits = JSON.parse(
      read("scripts/checks/github/github-browser-limits.json"),
    ) as Record<string, string>;
    const at = new Map(specGroups().map((s) => [basename(s.name), s.name]));
    for (const key of Object.keys(limits)) {
      const [file, ...title] = key.split(" › ");
      expect(at.has(file!), key).toBe(true);
      expect(read(`tests/e2e/${at.get(file!)}`), key).toContain(
        title.at(-1) ?? "test(",
      );
    }
  });
  it("takes one machine for a little and never more than its share of GitHub's 20", () => {
    expect([0, 5, 600, 601, 1e6].map(sharesFor)).toEqual([
      0,
      1,
      1,
      2,
      MOST_SHARES,
    ]);
    const workflow = read(".github/workflows/branch-browser.yml");
    expect(workflow.match(/^ {6}share_\d+:/gm)).toHaveLength(MOST_SHARES);
    // The machines GitHub bills for have names like ubuntu-24.04-8core or macos-15-large.
    expect(new Set(workflow.match(/runs-on: \S+/g))).toEqual(
      new Set(["runs-on: ubuntu-24.04"]),
    );
  });
});

describe("the one answer", () => {
  const plan = {
    changed: 3,
    broad: [],
    unmatched: [],
    specs: ["tests/e2e/a.spec.ts"],
    webkit: ["tests/e2e/w.spec.ts"],
    tests: 12,
    limits: [{ name: "a.spec.ts:3 › claps [main]", why: "too slow" }],
  };
  const report = (more = {}) =>
    JSON.stringify({ ran: 6, skipped: [], failed: [], flaky: [], ...more });
  it("passes only when every machine did, and names what the Mac must run", () => {
    const { state, text } = verdict(
      plan,
      { share_1: report(), share_2: report({ flaky: ["a.spec.ts:5 › x"] }) },
      2,
    );
    expect(state).toBe("passed");
    expect(text.split("\n")[0]).toBe(
      "PASSED: 12 tests on 2 machines. Not everything ran: 1 WebKit spec and 1 test left for the Mac.",
    );
    expect(text).toContain("rerun alone:\n  - a.spec.ts:5 › x");
    expect(text).toContain("w.spec.ts");
    expect(text).toContain("claps [main] (too slow)");
  });
  it("names each failure with its error", () => {
    const failed = [{ name: "a.spec.ts:7 › y", error: "Timed out" }];
    const { state, text } = verdict(
      plan,
      { share_1: report({ failed, why: "1 failed alone too" }) },
      1,
    );
    expect(state).toBe("failed");
    expect(text).toMatch(/^FAILED: 1 test failed, of 6 run\./);
    expect(text).toContain("a.spec.ts:7 › y\n      Timed out");
    expect(text).not.toContain("finish the job");
  });
  it("names a known fault of the site without failing the branch, and only that fault", () => {
    const faults = { "a.spec.ts › y": { error: "shift (0.240", why: "font" } };
    const answer = (error: string, more: object[] = []) =>
      verdict(
        { ...plan, tests: 6, webkit: [], limits: [] },
        {
          share_1: report({
            failed: [{ name: "a.spec.ts:7 › y [main]", error }, ...more],
            why: "failed alone too",
          }),
        },
        1,
        faults,
      );
    const known = answer("Error: shift (0.240 at 9 ms)");
    expect(known.state).toBe("passed");
    expect(known.text.split("\n")[0]).toBe(
      "PASSED: 5 tests on 1 machine. 1 known fault of the site still failed.",
    );
    expect(known.text).toContain("a.spec.ts:7 › y [main]\n      font");
    // A worse shift, another error, or another test failing beside it is the branch's own.
    expect(answer("Error: shift (0.310 at 9 ms)").state).toBe("failed");
    expect(answer("Timed out").state).toBe("failed");
    const both = answer("shift (0.240", [
      { name: "b.spec.ts:1 › z", error: "" },
    ]);
    expect(both.text).toMatch(/^FAILED: 1 test failed/);
  });
  it("knows faults only of tests that exist", () => {
    const faults = JSON.parse(
      read("scripts/checks/github/github-browser-known-faults.json"),
    ) as Record<string, { error: string; why: string }>;
    for (const [key, { error, why }] of Object.entries(faults)) {
      expect(specGroups().map((s) => basename(s.name))).toContain(
        key.split(" › ")[0],
      );
      expect(error && why).toBeTruthy();
    }
  });
  it("fails when a machine gave no report, stopped short, or the plan did", () => {
    expect(verdict(plan, { share_1: report() }, 2)).toMatchObject({
      state: "failed",
      text: expect.stringContaining("2 of 2: it gave no report"),
    });
    expect(
      verdict(plan, { share_1: report({ why: "5 tests ran, not 6" }) }, 1)
        .state,
    ).toBe("failed");
    expect(verdict(null, {}, 0).state).toBe("failed");
  });
  it("doesn't call a change passed that no browser test names", () => {
    const none = { ...plan, specs: [], webkit: [], limits: [], tests: 0 };
    expect(verdict(none, {}, 0).state).toBe("nothing");
    const { state, text } = verdict({ ...none, unmatched: ["x.ts"] }, {}, 0);
    expect(state).toBe("failed");
    expect(text).toContain("NOT TESTED");
  });
  it("names skipped tests in a pass, and fails when every test was skipped", () => {
    const five = { ...plan, tests: 5, webkit: [], limits: [] };
    const skipped = ["a.spec.ts:1 › p", "a.spec.ts:2 › q", "a.spec.ts:3 › r"];
    const some = verdict(five, { share_1: report({ ran: 2, skipped }) }, 1);
    expect(some.state).toBe("passed");
    expect(some.text.split("\n")[0]).toBe(
      "PASSED: 2 tests on 1 machine. Not everything ran: 3 tests skipped.",
    );
    for (const name of skipped) expect(some.text).toContain(name);
    const all = [...skipped, "a.spec.ts:4 › s", "a.spec.ts:5 › t"];
    const none = verdict(
      five,
      { share_1: report({ ran: 0, skipped: all }) },
      1,
    );
    expect(none.state).toBe("failed");
    expect(none.text).toMatch(/^FAILED: none of the 5 planned tests ran\./);
    expect(none.text).toContain("a.spec.ts:5 › t");
  });
  it("fails when the machines don't account for every planned test", () => {
    const { state, text } = verdict(plan, { share_1: report() }, 1);
    expect(state).toBe("failed");
    expect(text).toContain("account for 6 tests, not the 12 planned");
  });
  it("doesn't call it a pass when only the Mac can run what was reached", () => {
    const { state, text } = verdict(
      { ...plan, specs: [], tests: 0, limits: [] },
      {},
      0,
    );
    expect(state).toBe("nothing");
    expect(text).toContain("NOTHING RUN HERE");
    expect(text).toContain("w.spec.ts");
  });
  it("exits 0 for a pass only", () => {
    expect(["notice", "warning", "failure", undefined].map(exitCode)).toEqual([
      0, 3, 1, 1,
    ]);
    expect(annotation({ state: "nothing", text: "x" })).toMatch(/^::warning /);
    expect(annotation({ state: "passed", text: "x" })).toMatch(/^::notice /);
  });
  it("travels on one line", () => {
    expect(annotation({ state: "failed", text: "50%\nnext" })).toBe(
      "::error title=Browser tests::50%25%0Anext",
    );
  });
  it("is read only from a finished result", () => {
    const run = (name: string, status: string, conclusion: string | null) => ({
      name: `Browser tests: ${name}`,
      id: 7,
      status,
      conclusion,
    });
    const checks = {
      name: "Typecheck, lint and unit tests",
      id: 1,
      status: "completed",
      conclusion: "success",
    };
    const planned = run("plan", "completed", "success");
    expect(stateOf([checks])).toEqual({ state: "none" });
    expect(stateOf([planned, run("1 of 2", "in_progress", null)])).toEqual({
      state: "waiting",
    });
    expect(stateOf([planned, run("result", "completed", "failure")])).toEqual({
      state: "done",
      id: 7,
    });
    expect(stateOf([run("plan", "completed", "cancelled")])).toEqual({
      state: "stopped",
    });
  });
});
