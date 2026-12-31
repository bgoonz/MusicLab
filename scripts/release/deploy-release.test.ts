import { describe, expect, it } from "vitest";
import { releasePlan, runRelease } from "./deploy-release.mjs";
import { checkAfterDeploy } from "../golden-path/after-deploy.mjs";

const quiet = { log: () => {}, error: () => {} };

describe("a release of several parts", () => {
  it("goes in the rules' order and runs the golden path once, after the last checked part", () => {
    expect(releasePlan("app,sandbox").steps).toEqual([
      { part: "sandbox", goldenPathAfter: "app" },
      { part: "app", goldenPathAfter: null },
    ]);
    expect(
      releasePlan("app,worker,rules,sandbox").steps.map((s) => s.part),
    ).toEqual(["rules", "sandbox", "worker", "app"]);
    expect(releasePlan("sandbox,worker").steps).toEqual([
      { part: "sandbox", goldenPathAfter: null },
      { part: "worker", goldenPathAfter: null },
    ]);
    // A single part still runs its own check.
    expect(releasePlan("app").steps).toEqual([
      { part: "app", goldenPathAfter: null },
    ]);
  });

  it("refuses unknown parts, an empty list and a rollback", () => {
    expect(releasePlan("app,web").error).toContain("web");
    expect(releasePlan("").error).toBeDefined();
    expect(
      runRelease(["app", "--rollback", "x"], {
        root: ".",
        run: () => ({ status: 0 }) as never,
        log: quiet,
      }),
    ).toBe(1);
  });

  it("deploys each part through deploy.mjs and stops at the first failure", () => {
    const calls: { args: string[]; later?: string }[] = [];
    const run = (
      _cmd: string,
      args: string[],
      opts: { env: NodeJS.ProcessEnv },
    ) => {
      calls.push({ args, later: opts.env.GOLDEN_PATH_LATER });
      return { status: args[1] === "worker" ? 1 : 0 };
    };
    const checked: string[] = [];
    const code = runRelease(["app,sandbox,worker", "--who", "me"], {
      root: ".",
      run: run as never,
      env: {},
      log: quiet,
      check: (part) => checked.push(part),
    });
    expect(code).toBe(1);
    // The sandbox went live with its check deferred to the app, which never came: it is checked now.
    expect(checked).toEqual(["sandbox"]);
    expect(calls).toEqual([
      { args: ["scripts/deploy.mjs", "sandbox", "--who", "me"], later: "app" },
      {
        args: ["scripts/deploy.mjs", "worker", "--who", "me"],
        later: undefined,
      },
    ]);
  });

  it("the deferred part's deploy skips its own golden path and says when it runs", () => {
    const lines: string[] = [];
    const run = () => {
      throw new Error("must not run");
    };
    expect(
      checkAfterDeploy("sandbox", {
        root: ".",
        run,
        env: { GOLDEN_PATH_LATER: "app" },
        log: { log: (l: string) => lines.push(l), warn: () => {} },
      }),
    ).toBe("skipped");
    expect(lines.join("")).toContain("after the app deploy");
  });
});
