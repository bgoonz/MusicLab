import { describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import {
  chooseWorkers,
  filePattern,
  LIGHT_RUNS,
  opensWebkit,
  otherHeldSlots,
  parseWorkers,
  ROOM,
  suiteWorkers,
  waitForRoom,
  webkitWorkers,
} from "./e2e-workers.mjs";
import { lockCommand } from "../../machine/lockf.mjs";

describe("chooseWorkers", () => {
  // Free capacity is measured against heavy.sh's ceiling, 1.5 x 12 cores = 18 here.
  it("takes about half the free capacity when nothing else heavy runs", () => {
    expect(chooseWorkers({ cores: 12, load: 0, others: 0 })).toBe(6);
    expect(chooseWorkers({ cores: 12, load: 6, others: 0 })).toBe(6);
    // A quiet evening on this Mac: apps, the Simulator and sessions keep the load near 7.
    expect(chooseWorkers({ cores: 12, load: 7.1, others: 0 })).toBe(5);
    expect(chooseWorkers({ cores: 12, load: 10, others: 0 })).toBe(4);
  });
  it("never goes above 6 on a bigger machine, or below 2 on a busy one", () => {
    expect(chooseWorkers({ cores: 32, load: 0, others: 0 })).toBe(6);
    expect(chooseWorkers({ cores: 12, load: 13, others: 0 })).toBe(2);
    expect(chooseWorkers({ cores: 12, load: 40, others: 2 })).toBe(2);
  });
  it("gives each held heavy slot a share, even before its load shows", () => {
    expect(chooseWorkers({ cores: 12, load: 1, others: 1 })).toBe(3);
    expect(chooseWorkers({ cores: 12, load: 1, others: 2 })).toBe(2);
  });
  it("follows the load when that is the tighter limit", () => {
    expect(chooseWorkers({ cores: 12, load: 12, others: 0 })).toBe(3);
    expect(chooseWorkers({ cores: 12, load: 12, others: 1 })).toBe(3);
  });
  it("uses heavy.sh's factor", () => {
    expect(chooseWorkers({ cores: 12, load: 7, others: 0, maxLoad: 1 })).toBe(2);
  });
});

describe("suiteWorkers", () => {
  it("leaves the count to the command line's --workers or -j", () => {
    expect(suiteWorkers(["node", "pw", "test", "--workers=1"], {}).workers).toBeUndefined();
    expect(suiteWorkers(["node", "pw", "test", "--workers", "1"], {}).workers).toBeUndefined();
    expect(suiteWorkers(["node", "pw", "test", "-j", "3"], {}).workers).toBeUndefined();
  });
  it("works nothing out in a test worker, where only the runner's count matters", () => {
    expect(suiteWorkers(["node", "workerProcessEntry.js"], { TEST_WORKER_INDEX: "3" })).toEqual({ workers: undefined });
    expect(suiteWorkers([], { TEST_WORKER_INDEX: "0", PL_E2E_WORKERS_CHOSEN: "4" })).toEqual({ workers: 4 });
  });
  it("takes PW_WORKERS as given, and refuses nonsense", () => {
    const env: Record<string, string> = { PW_WORKERS: "9" };
    expect(suiteWorkers([], env)).toEqual({ workers: 9, note: "PW_WORKERS=9" });
    // Said once: a test worker loading the config again gets the count without the note.
    expect(suiteWorkers([], env)).toEqual({ workers: 9 });
    expect(() => suiteWorkers([], { PW_WORKERS: "lots" })).toThrow(/Invalid worker count/);
    expect(() => parseWorkers("0")).toThrow();
  });
  it("works the count out once and hands it to the test workers", () => {
    const dir = mkdtempSync(join(tmpdir(), "pl-w-"));
    const env: Record<string, string> = { PRACTICE_LAB_HEAVY_DIR: dir };
    const first = suiteWorkers([], env);
    expect(first.workers).toBeGreaterThanOrEqual(2);
    expect(first.workers).toBeLessThanOrEqual(6);
    expect(first.note).toMatch(/cores, load/);
    expect(env.PL_E2E_WORKERS_CHOSEN).toBe(String(first.workers));
    expect(suiteWorkers([], env)).toEqual({ workers: first.workers });
    rmSync(dir, { recursive: true });
  });
});

describe("waitForRoom, before a release's browser run", () => {
  /** A Mac whose room for browsers changes at the given seconds, on a clock of its own. */
  const mac = (changes: [second: number, workers: number, byLoad?: number, others?: number][]) => {
    let ms = 0;
    const said: string[] = [];
    return {
      said,
      on: {
        now: () => ms,
        sleep: async (wait: number) => void (ms += wait),
        look: () => {
          const [, workers, byLoad = workers, others = 0] = changes.filter(([at]) => at * 1000 <= ms).at(-1)!;
          return { workers, byLoad, others, note: "a note" };
        },
        say: (line: string) => void said.push(line),
      },
    };
  };
  it("goes at once, and says nothing, when there is room for five", async () => {
    const quiet = mac([[0, 5]]);
    expect(await waitForRoom(quiet.on)).toEqual({ waited: 0, workers: 5, light: 0 });
    expect(quiet.said).toEqual([]);
  });
  it("waits out a neighbour that ends soon, and says why it waited", async () => {
    // 21 December, 20:15: the other suite ended two minutes after the release began with 2 browsers.
    const busy = mac([[0, 2], [150, 4], [200, 5]]);
    expect(await waitForRoom(busy.on)).toEqual({ waited: 200_000, workers: 5, light: 0 });
    expect(busy.said).toHaveLength(2);
    expect(busy.said[0]).toContain("room for only 2 browsers now (a note)");
    expect(busy.said[1]).toContain("waited 200s");
  });
  it("takes four when the load has settled and a fifth isn't coming", async () => {
    expect(await waitForRoom(mac([[0, 4]]).on)).toEqual({ waited: ROOM.settle, workers: 4, light: 0 });
    // Room that went away again starts the count afresh.
    const { waited } = await waitForRoom(mac([[0, 4], [60, 3], [100, 4]]).on);
    expect(waited).toBe(100_000 + ROOM.settle);
  });
  it("goes with five beside a run that barely uses the Mac, once the load has settled", async () => {
    // 29 December, 15:58: a layout suite held a slot for 8 minutes while the load fell from 12 to 4.
    const idle = mac([[0, 3, 3, 1], [50, 3, 5, 1], [471, 6, 6, 0]]);
    expect(await waitForRoom(idle.on)).toEqual({ waited: 50_000 + ROOM.settle, workers: 5, light: 1 });
    expect(idle.said[1]).toContain("light, so room for 5 browsers");
  });
  it("doesn't take a run that joined, or one that got busy, for light", async () => {
    const joined = await waitForRoom(mac([[0, 3, 6, 1], [60, 2, 6, 2]]).on);
    expect(joined).toEqual({ waited: 60_000 + ROOM.settle, workers: 5, light: 2 });
    const busy = await waitForRoom(mac([[0, 3, 5, 1], [60, 3, 4, 1]]).on);
    expect(busy).toEqual({ waited: ROOM.most, workers: 3, light: 0 });
  });
  it("never holds a release up for longer than its limit", async () => {
    expect(await waitForRoom(mac([[0, 2]]).on)).toEqual({ waited: ROOM.most, workers: 2, light: 0 });
  });
});

describe("WebKit project", () => {
  it("caps WebKit at 2, never above the suite, PW_WEBKIT_WORKERS to change it", () => {
    expect(webkitWorkers(6, {})).toBe(2);
    expect(webkitWorkers(1, {})).toBe(1);
    expect(webkitWorkers(6, { PW_WEBKIT_WORKERS: "4" })).toBe(4);
    expect(webkitWorkers(Infinity, {})).toBe(2);
  });
  it("finds the specs that open WebKit", () => {
    expect(opensWebkit(`test.use({ ...iPhone, browserName: "webkit", launchOptions: {} });`)).toBe(true);
    expect(opensWebkit(`const browser = await playwright.webkit.launch();`)).toBe(true);
    expect(opensWebkit(`// checked in WebKit elsewhere; w.webkitSpeechRecognition = Fake;`)).toBe(false);
  });
  it("matches those files by name only", () => {
    const pattern = filePattern(["iphone.spec.ts", "a+b.spec.ts"]);
    expect(pattern.test("/repo/tests/e2e/iphone.spec.ts")).toBe(true);
    expect(pattern.test("C:\\repo\\tests\\e2e\\a+b.spec.ts")).toBe(true);
    expect(pattern.test("/repo/tests/e2e/xiphone.spec.ts")).toBe(false);
    expect(pattern.test("/repo/tests/e2e/iphone.spec.tsx")).toBe(false);
    expect(filePattern([]).test("/repo/tests/e2e/iphone.spec.ts")).toBe(false);
  });
});

describe.runIf(["darwin", "win32"].includes(process.platform))("otherHeldSlots", { timeout: 20_000 }, () => {
  it("counts slots another process holds, not free ones or this run's own", async () => {
    const dir = mkdtempSync(join(tmpdir(), "pl-slots-"));
    const lock = (name: string) => join(dir, name);
    for (const name of ["practice-lab-heavy.lock", "practice-lab-heavy-2.lock"]) writeFileSync(lock(name), "");
    // Hold slots 1 and 2 the way heavy.sh does; slot 3's file doesn't exist.
    // Each holder is its own process group, so the whole group (lockf and its sleep) can be stopped.
    const holders = ["practice-lab-heavy.lock", "practice-lab-heavy-2.lock"].map((name) => {
      const [file = "", ...args] = lockCommand(["-k", "-s", lock(name), "sh", "-c", "echo held; exec sleep 30"]);
      return spawn(file, args, {
        stdio: ["ignore", "pipe", "ignore"],
        detached: process.platform !== "win32",
      });
    });
    const stop = (h: (typeof holders)[number]) => {
      try {
        // Windows has no process groups; it ends the holder's command with the holder.
        process.kill(process.platform === "win32" ? h.pid! : -h.pid!, "SIGKILL");
      } catch {
        /* already gone */
      }
    };
    try {
      await Promise.all(holders.map((h) => new Promise((resolve) => h.stdout.once("data", resolve))));
      expect(otherHeldSlots({ PRACTICE_LAB_HEAVY_DIR: dir })).toBe(2);
      expect(otherHeldSlots({ PRACTICE_LAB_HEAVY_DIR: dir, PRACTICE_LAB_HEAVY_SLOT: "2" })).toBe(1);
      // A release beside runs found light gives them no share; one that joined since still takes its own.
      const count = (light?: string) =>
        suiteWorkers([], {
          PRACTICE_LAB_HEAVY_DIR: dir,
          PRACTICE_LAB_HEAVY_MAX_LOAD: "100",
          ...(light && { [LIGHT_RUNS]: light }),
        }).workers;
      const room = (others: number) =>
        chooseWorkers({ cores: availableParallelism(), load: 0, others, maxLoad: 100 });
      expect(count()).toBe(room(2));
      expect(count("1")).toBe(room(1));
      expect(count("2")).toBe(Math.min(5, room(0)));
      const [first] = holders as [(typeof holders)[number]];
      stop(first);
      await new Promise((resolve) => first.once("exit", resolve));
      await expect
        .poll(() => otherHeldSlots({ PRACTICE_LAB_HEAVY_DIR: dir, PRACTICE_LAB_HEAVY_SLOT: "2" }), { timeout: 3000 })
        .toBe(0);
    } finally {
      holders.forEach(stop);
      rmSync(dir, { recursive: true });
    }
  });
});
