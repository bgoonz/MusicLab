import { describe, expect, it } from "vitest";
import { rerunPlan, rerunVerdict, testsOf } from "./e2e-rerun.mjs";

// The shape of Playwright's JSON report, cut to what the rerun reads.
const spec = (file: string, line: number, title: string, status: string, projectName = "main") => ({
  title,
  file,
  line,
  tests: [{ projectName, status }],
});
const report = (specs: object[], errors: object[] = []) => ({
  suites: [{ title: "a.spec.ts", file: "a.spec.ts", specs: [], suites: [{ title: "Tuner", specs }] }],
  errors,
});

describe("testsOf", () => {
  it("names each test by file, line, describe, title and project", () => {
    const r = {
      suites: [
        {
          title: "a.spec.ts",
          specs: [spec("a.spec.ts", 3, "loads", "expected")],
          suites: [{ title: "Tuner", specs: [spec("a.spec.ts", 9, "hears A4", "unexpected", "webkit")] }],
        },
      ],
    };
    expect(testsOf(r)).toMatchObject([
      { name: "a.spec.ts:3 › loads [main]", status: "expected", file: "a.spec.ts", line: 3, skips: [] },
      { name: "a.spec.ts:9 › Tuner › hears A4 [webkit]", status: "unexpected" },
    ]);
  });
});

describe("rerunPlan", () => {
  const failedTwo = report([
    spec("a.spec.ts", 5, "one", "unexpected"),
    spec("a.spec.ts", 9, "two", "unexpected"),
    spec("a.spec.ts", 12, "three", "expected"),
  ]);
  const lastRun = { status: "failed", failedTests: ["id1", "id2"] };

  it("passes a suite that passed, without a rerun", () => {
    expect(rerunPlan({ ok: true, report: null, lastRun: null })).toEqual({ action: "pass" });
  });
  it("reruns only the failed tests", () => {
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun })).toEqual({
      action: "rerun",
      count: 2,
      failed: ["a.spec.ts:5 › Tuner › one [main]", "a.spec.ts:9 › Tuner › two [main]"],
    });
  });
  it("fails without a rerun when something broke outside the tests", () => {
    const broken = report([], [{ message: "Error: Timed out waiting 60000ms from config.webServer.\n at ..." }]);
    expect(rerunPlan({ ok: false, report: broken, lastRun })).toEqual({
      action: "fail",
      why: "errors outside the tests: Error: Timed out waiting 60000ms from config.webServer.",
    });
  });
  it("fails without a rerun when there is no report, no failed test, or the run was stopped", () => {
    expect(rerunPlan({ ok: false, report: null, lastRun }).action).toBe("fail");
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun: null }).action).toBe("fail");
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun: { status: "failed", failedTests: [] } }).action).toBe(
      "fail",
    );
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun: { ...lastRun, status: "interrupted" } }).action).toBe(
      "fail",
    );
  });
  it("fails without a rerun when too many failed to be load", () => {
    const many = { status: "failed", failedTests: Array.from({ length: 31 }, (_, i) => "id" + i) };
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun: many })).toEqual({
      action: "fail",
      why: "31 tests failed, more than 30 to rerun alone: not just load",
    });
    expect(rerunPlan({ ok: false, report: failedTwo, lastRun: many, max: 40 }).action).toBe("rerun");
  });
});

describe("rerunVerdict", () => {
  it("passes when every failed test passes alone, and lists them as flaky", () => {
    const alone = report([spec("a.spec.ts", 5, "one", "expected"), spec("a.spec.ts", 9, "two", "expected")]);
    expect(rerunVerdict({ ok: true, report: alone, count: 2 })).toEqual({
      ok: true,
      passedAlone: ["a.spec.ts:5 › Tuner › one [main]", "a.spec.ts:9 › Tuner › two [main]"],
      failedAlone: [],
    });
  });
  it("fails when a test fails alone too", () => {
    const alone = report([spec("a.spec.ts", 5, "one", "expected"), spec("a.spec.ts", 9, "two", "unexpected")]);
    expect(rerunVerdict({ ok: false, report: alone, count: 2 })).toMatchObject({
      ok: false,
      failedAlone: ["a.spec.ts:9 › Tuner › two [main]"],
      why: "1 failed alone too",
    });
  });
  it("fails when a test is skipped alone: only a pass counts", () => {
    const alone = report([spec("a.spec.ts", 5, "one", "expected"), spec("a.spec.ts", 9, "two", "skipped")]);
    expect(rerunVerdict({ ok: true, report: alone, count: 2 }).ok).toBe(false);
  });
  it("fails when the rerun ran other tests than the failed ones", () => {
    const everything = report([spec("a.spec.ts", 5, "one", "expected")]);
    expect(rerunVerdict({ ok: true, report: everything, count: 2 })).toMatchObject({
      ok: false,
      why: "the rerun ran 1 tests, not the 2 that failed",
    });
  });
  it("fails without a report, on errors outside the tests, or a failing exit", () => {
    expect(rerunVerdict({ ok: true, report: null, count: 1 }).ok).toBe(false);
    const errored = report([spec("a.spec.ts", 5, "one", "expected")], [{ message: "boom" }]);
    expect(rerunVerdict({ ok: true, report: errored, count: 1 }).ok).toBe(false);
    const passed = report([spec("a.spec.ts", 5, "one", "expected")]);
    expect(rerunVerdict({ ok: false, report: passed, count: 1 })).toMatchObject({ ok: false, why: "the rerun failed" });
  });
});
