import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  deal,
  groupOf,
  listLine,
  specGroups,
  summary,
  timeKey,
} from "./github-browser.mjs";

describe("which browser tests may run on GitHub's machines", () => {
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
        readFileSync(join(import.meta.dirname, "../tests/e2e", s.name), "utf8"),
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
    const names = new Set(specGroups().map((s) => s.name));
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
