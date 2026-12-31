import { describe, expect, it } from "vitest";
import { HOSTED_API, hostedTests, notRun } from "./e2e-hosted.mjs";
import { rerunPlan } from "./e2e-rerun.mjs";
import { FOUNDATIONS } from "../release-select.mjs";
import { readSpecs } from "../spec-files.mjs";

// The shape of Playwright's JSON report, cut to what is read here.
const NO_WORKER = "No Worker address: run with E2E_FREE_API=https://free.test.";
const spec = (
  file: string,
  line: number,
  title: string,
  status: string,
  skip?: string,
) => ({
  title,
  file,
  line,
  tests: [
    {
      projectName: "main",
      status,
      annotations:
        skip === undefined ? [] : [{ type: "skip", description: skip }],
    },
  ],
});
const report = (...specs: ReturnType<typeof spec>[]) => ({
  suites: [...new Set(specs.map((s) => s.file))].map((file) => ({
    title: file,
    file,
    specs: specs.filter((s) => s.file === file),
  })),
  errors: [],
});
const texts = new Map([
  ["tests/e2e/song.spec.ts", `const NO_WORKER = "${NO_WORKER}";`],
  ["tests/e2e/tuner.spec.ts", "nothing hosted"],
]);

describe("hostedTests", () => {
  it("picks only the tests that skipped for want of a Worker address", () => {
    const r = hostedTests(
      report(
        spec("song.spec.ts", 5, "opens", "expected"),
        spec("song.spec.ts", 9, "separates", "skipped", NO_WORKER),
        spec("song.spec.ts", 20, "on a phone", "skipped", "This browser can't"),
        spec("song.spec.ts", 30, "off", "skipped"),
      ),
      texts,
    );
    expect(r.args).toEqual(["song.spec.ts:9"]);
    expect(r.tests.map((t) => t.name)).toEqual([
      "song.spec.ts:9 › separates [main]",
    ]);
    expect(r.why).toBeUndefined();
  });
  it("names a line once when a loop writes several tests on it", () => {
    const r = hostedTests(
      report(
        spec("song.spec.ts", 9, "separates a", "skipped", NO_WORKER),
        spec("song.spec.ts", 9, "separates b", "skipped", NO_WORKER),
      ),
      texts,
    );
    expect(r.args).toEqual(["song.spec.ts:9"]);
    expect(r.tests).toHaveLength(2);
  });
  it("has nothing to run when no such spec was in the suite", () => {
    expect(
      hostedTests(
        report(spec("tuner.spec.ts", 1, "hears A4", "expected")),
        texts,
      ),
    ).toEqual({
      tests: [],
      args: [],
    });
  });
  it("fails when a spec that names the setting has no test that skipped for it", () => {
    const reworded = report(
      spec("song.spec.ts", 9, "separates", "skipped", "No Worker here"),
    );
    expect(hostedTests(reworded, texts).why).toMatch(
      /^song\.spec\.ts names E2E_FREE_API/,
    );
  });
});

describe("notRun", () => {
  const { tests } = hostedTests(
    report(
      spec("song.spec.ts", 9, "separates", "skipped", NO_WORKER),
      spec("song.spec.ts", 20, "sends once", "skipped", NO_WORKER),
    ),
    texts,
  );
  it("is empty when every test ran, one that a rerun alone settles too", () => {
    const ran = report(
      spec("song.spec.ts", 9, "separates", "expected"),
      spec("song.spec.ts", 20, "sends once", "unexpected"),
    );
    expect(notRun(ran, tests)).toEqual([]);
  });
  it("names a test that skipped again or is missing, though Playwright itself passes", () => {
    const quiet = report(
      spec("song.spec.ts", 9, "separates", "skipped", NO_WORKER),
    );
    expect(rerunPlan({ ok: true, report: quiet, lastRun: null }).action).toBe(
      "pass",
    );
    expect(notRun(quiet, tests)).toEqual([
      "song.spec.ts:9 › separates [main]",
      "song.spec.ts:20 › sends once [main]",
    ]);
    expect(notRun(null, tests)).toHaveLength(2);
  });
});

it("uses an address no real server can have", () => {
  expect(new URL(HOSTED_API).hostname).toMatch(/\.test$/);
});

it("finds the hosted tests' specs by the setting they name, and runs the whole suite when this logic changes", () => {
  const naming = [...readSpecs(process.cwd())].filter(([, text]) =>
    text.includes("E2E_FREE_API"),
  );
  expect(naming.map(([file]) => file)).toEqual(
    expect.arrayContaining([
      "tests/e2e/people/feedback.spec.ts",
      "tests/e2e/tools/songs/song-studio.spec.ts",
    ]),
  );
  expect(FOUNDATIONS.some((re) => re.test("scripts/checks/browser/e2e-hosted.mjs"))).toBe(
    true,
  );
});
