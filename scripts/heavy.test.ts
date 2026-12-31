import { afterAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { shellScript } from "./machine/windows.mjs";

// heavy.sh's load gate, with stand-in sysctl and memory_pressure on the PATH and a lock folder of its own.
// The lock is macOS's lockf, or scripts/machine/lockf.mjs on Windows.
const scratch = mkdtempSync(join(tmpdir(), "pl-heavy-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const script = join(import.meta.dirname, "heavy.sh");

function heavy(
  machine: { cores?: string; load?: string; free?: string },
  env: Record<string, string> = {},
  name = "sh",
) {
  const bin = mkdtempSync(join(scratch, "bin-"));
  const sysctl = join(bin, "sysctl");
  writeFileSync(
    sysctl,
    `#!/bin/sh
case "$2" in
  hw.ncpu) ${machine.cores === undefined ? "exit 1" : `echo ${machine.cores}`} ;;
  vm.loadavg) ${machine.load === undefined ? "exit 1" : `echo "{ ${machine.load} 1.00 1.00 }"`} ;;
esac
`,
  );
  const pressure = join(bin, "memory_pressure");
  writeFileSync(pressure, `#!/bin/sh\necho "System-wide memory free percentage: ${machine.free ?? "60"}%"\n`);
  chmodSync(sysctl, 0o755);
  chmodSync(pressure, 0o755);
  if (machine.free === "") rmSync(pressure);
  const {
    PRACTICE_LAB_HEAVY_HELD: _,
    PRACTICE_LAB_HEAVY_SLOT: __,
    PRACTICE_LAB_RELEASE_SUITE: ___,
    ...rest
  } = process.env;
  const [file = "", ...args] = shellScript(script);
  return spawnSync(file, [...args, "sh", "-c", 'echo "ran in slot $PRACTICE_LAB_HEAVY_SLOT"', name], {
    encoding: "utf8",
    env: {
      ...rest,
      PATH: `${bin}${delimiter}${process.env.PATH}`,
      PRACTICE_LAB_HEAVY_DIR: mkdtempSync(join(scratch, "locks-")),
      PRACTICE_LAB_HEAVY_METRICS: "0",
      // Check once, don't wait.
      PRACTICE_LAB_HEAVY_MAX_WAIT: "0",
      ...env,
    },
  });
}

describe.runIf(["darwin", "win32"].includes(process.platform))("heavy.sh load gate", { timeout: 20_000 }, () => {
  it("runs when the load is at most 1.5 x the cores, and tells the run its slot", () => {
    const run = heavy({ cores: "12", load: "18.00" });
    expect(run.status).toBe(0);
    expect(run.stdout).toBe("ran in slot 1\n");
  });
  it("waits while the load is above 1.5 x the cores, and says why", () => {
    const run = heavy({ cores: "12", load: "18.01" });
    expect(run.status).toBe(75);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("the load average is 18.01, above 18 (1.5 x 12 cores");
  });
  it("takes its factor from PRACTICE_LAB_HEAVY_MAX_LOAD", () => {
    expect(heavy({ cores: "12", load: "30" }, { PRACTICE_LAB_HEAVY_MAX_LOAD: "3" }).status).toBe(0);
    expect(heavy({ cores: "12", load: "13" }, { PRACTICE_LAB_HEAVY_MAX_LOAD: "1" }).stderr).toContain("above 12 (1 x");
  });
  it("goes ahead when it can't read the load", () => {
    expect(heavy({ cores: "12" }).status).toBe(0);
    expect(heavy({ load: "99" }).status).toBe(0);
  });
  it("still waits on memory first", () => {
    const run = heavy({ cores: "12", load: "1", free: "10" });
    expect(run.status).toBe(75);
    expect(run.stderr).toContain("less than 25% of memory is free");
  });
  it.runIf(process.platform === "win32")("reads Windows' own free memory", () => {
    const machine = { cores: "12", load: "1", free: "" };
    expect(heavy(machine, { PRACTICE_LAB_HEAVY_MIN_FREE: "0" }).status).toBe(0);
    const run = heavy(machine, { PRACTICE_LAB_HEAVY_MIN_FREE: "101" });
    expect(run.status).toBe(75);
    expect(run.stderr).toContain("less than 101% of memory is free");
  });
});

// checks.mjs takes release-suite.lock before a release's browser tests; no such hold on the Windows PC.
describe.runIf(process.platform === "darwin")("heavy.sh during a release", { timeout: 20_000 }, () => {
  const quiet = { cores: "12", load: "3" };
  /** A shared folder whose release lock names this process (alive), or the one given. */
  const shared = (pid: number = process.pid) => {
    const dir = mkdtempSync(join(scratch, "shared-"));
    writeFileSync(join(dir, "release-suite.lock"), JSON.stringify({ pid, who: "browser-full" }, null, 2) + "\n");
    return { PRACTICE_LAB_SHARED_DIR: dir };
  };
  it("keeps another browser suite waiting, and says why", () => {
    const run = heavy(quiet, shared(), "playwright");
    expect(run.status).toBe(75);
    expect(run.stdout).toBe("");
    expect(run.stderr).toContain("a release's browser tests are running");
  });
  it("knows a package script that runs Playwright", () => {
    for (const name of ["test:layout-shift", "test:app", "test:acceptance", "test:e2e:live"])
      expect(heavy(quiet, shared(), name).status, name).toBe(75);
  });
  it("lets the release itself, and everything that isn't a browser suite, through", () => {
    expect(heavy(quiet, { ...shared(), PRACTICE_LAB_RELEASE_SUITE: "1" }, "playwright").status).toBe(0);
    for (const name of ["checks.mjs", "deploy.mjs", "vitest"]) expect(heavy(quiet, shared(), name).status).toBe(0);
  });
  it("holds nothing with no release, or one whose process is gone", () => {
    expect(heavy(quiet, { PRACTICE_LAB_SHARED_DIR: scratch }, "playwright").status).toBe(0);
    const gone = spawnSync("true").pid;
    expect(heavy(quiet, shared(gone), "playwright").status).toBe(0);
  });
  it("lets a suite compete again after the longest hold", () => {
    expect(heavy(quiet, { ...shared(), PRACTICE_LAB_RELEASE_HOLD: "0" }, "playwright").status).toBe(0);
  });
});
