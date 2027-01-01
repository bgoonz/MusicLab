import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseToolFile,
  type RunStatus,
  type WaitingBuild,
} from "@practice-lab/protocol";
import {
  entryOfRun,
  holdRun,
  onBackgroundFinish,
  startBuild,
  type BuildEntry,
} from "../../services/ai/builds/build-history";
import {
  loadPausedBuild,
  rememberRunningBuild,
  type PausedBuild,
} from "../../services/ai/builds/paused-build";
import {
  IndexedDbToolRepository,
  buildVersionId,
} from "../../services/tools/tools";
import { collectWaitingBuilds, saveWaitingBuild } from "./collect-builds";
import { onToolCollected } from "./tool-collected";

const presence = vi.hoisted(() => ({ willPick: false }));
vi.mock("../../services/ai/builds/build-history", async (original) => ({
  ...(await original<
    typeof import("../../services/ai/builds/build-history")
  >()),
  workshopWillPick: () => presence.willPick,
}));

const OWNER = "ann";
const runId = "run-0123456789abcdef";
const tool = (id = "drone-1", title = "Drone Lab") =>
  parseToolFile(
    `<script type="application/lab-manifest">{"id":"${id}","version":1,"sdkVersion":"0","title":"${title}","description":"A drone.","category":"Technique"}</script><p>${title}</p>`,
  );
const waiting = (more: Partial<WaitingBuild> = {}): WaitingBuild => ({
  runId,
  status: "done",
  mode: "create",
  label: "Built: a drone",
  review: false,
  startedAt: Date.now() - 60_000,
  paid: false,
  ...more,
});
const done = (made = tool()): RunStatus =>
  ({
    status: "done",
    paid: false,
    event: { type: "tool", tool: made, summary: "Done." },
  }) as RunStatus;

let n = 0;
const repo = () => new IndexedDbToolRepository(OWNER, `collect-${++n}`);
const storage = new Map<string, string>();
let told: BuildEntry[] = [];
let stop = () => {};
const link = vi.fn(async (_link: object, _toolId: string) => true);

/** The Worker, as every device sees it: `seen` builds are offered no more, and say they are saved. */
function worker(build: WaitingBuild, status: RunStatus) {
  let seen = false;
  return {
    waitingBuilds: vi.fn(async () => (seen ? [] : [build])),
    runStatus: vi.fn(async () => (seen ? { ...status, saved: true } : status)),
    buildSeen: vi.fn(async () => void (seen = true)),
  };
}
const collect = (
  tools: IndexedDbToolRepository,
  lookup: ReturnType<typeof worker>,
) => collectWaitingBuilds({ owner: OWNER, tools, lookup, link });

beforeEach(() => {
  storage.clear();
  for (const name of ["localStorage", "sessionStorage"])
    vi.stubGlobal(name, {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    });
  told = [];
  link.mockClear();
  stop();
  stop = onBackgroundFinish((entry) => told.push(entry));
});

describe("collecting a build whose page was closed", () => {
  it("another device saves it on whatever page it opens, says so, and it is offered no more", async () => {
    const tools = repo();
    const lookup = worker(waiting(), done());
    expect(await collect(tools, lookup)).toEqual({ running: false });
    expect(await tools.versions("drone-1")).toEqual([
      expect.objectContaining({
        id: buildVersionId(runId),
        label: "Built: a drone",
        kind: "created",
      }),
    ]);
    expect(told).toEqual([
      expect.objectContaining({
        status: "done",
        toolId: "drone-1",
        title: "Drone Lab",
        prompt: "a drone",
      }),
    ]);
    await collect(tools, lookup);
    expect(told).toHaveLength(1);
  });

  it("links a tool built for a lesson's plan, and saves it all the same when that fails", async () => {
    const lessonLink = { lessonId: "l1", itemId: "i1", lessonTitle: "Tuesday" };
    for (const answer of [
      async () => true,
      async () => Promise.reject(new Error("no")),
    ]) {
      storage.clear();
      link.mockReset().mockImplementation(answer);
      startBuild(OWNER, {
        mode: "create",
        prompt: "a drone",
        model: "auto",
        run: {
          id: runId,
          label: "Built: a drone",
          attempt: 0,
          review: false,
          lessonLink,
        },
      });
      const tools = repo();
      const lookup = worker(waiting(), done());
      await collect(tools, lookup);
      expect(link.mock.calls).toEqual([[lessonLink, "drone-1"]]);
      expect(await tools.get("drone-1")).not.toBeNull();
      expect(lookup.buildSeen).toHaveBeenCalledWith(runId);
    }
  });

  it("two devices that both have it save one version", async () => {
    const tools = repo();
    const [a, b] = [worker(waiting(), done()), worker(waiting(), done())];
    await Promise.all([collect(tools, a), collect(tools, b)]);
    expect(await tools.versions("drone-1")).toHaveLength(1);
    expect((await tools.get("drone-1"))?.versionCount).toBe(1);
  });

  it("never puts an old build over what was changed since", async () => {
    const tools = repo();
    await collect(tools, worker(waiting(), done()));
    // Edited on this device, so the version the build made is gone.
    const edited = await tools.addVersion({
      tool: tool("drone-1", "My Drone"),
      label: "Edited by hand",
      kind: "edited",
    });
    await tools.keepOnly("drone-1", edited.version.id, [buildVersionId(runId)]);
    // A device whose "seen" was lost offers it again.
    await collect(tools, worker(waiting(), done()));
    expect((await tools.get("drone-1"))?.title).toBe("My Drone");
    expect(await tools.versions("drone-1")).toHaveLength(1);
  });

  it("leaves it to a page of this browser that is waiting for it", async () => {
    const tools = repo();
    const lookup = worker(waiting(), done());
    const release = holdRun(runId);
    await collect(tools, lookup);
    expect(lookup.runStatus).not.toHaveBeenCalled();
    release();
    await collect(tools, lookup);
    expect(await tools.list()).toHaveLength(1);
  });

  it("asks to look again while one runs, and stops for someone who signed out", async () => {
    const lookup = worker(waiting({ status: "running" }), done());
    expect(await collect(repo(), lookup)).toEqual({ running: true });
    const tools = repo();
    await collectWaitingBuilds({
      owner: OWNER,
      tools,
      lookup: worker(waiting(), done()),
      link,
      stopped: () => true,
    });
    expect(await tools.list()).toEqual([]);
  });

  it("one this device started is looked for again while the Workshop is open", async () => {
    presence.willPick = true;
    startBuild(OWNER, {
      mode: "create",
      prompt: "a drone",
      run: { id: runId, label: "Built: a drone", attempt: 1, review: false },
    } as never);
    expect(await collect(repo(), worker(waiting(), done()))).toEqual({
      running: true,
    });
    presence.willPick = false;
  });

  it("one that can't be saved now still waits", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const tools = repo();
    vi.spyOn(tools, "addVersion").mockRejectedValue(new Error("offline"));
    const lookup = worker(waiting(), done());
    const looking = collect(tools, lookup);
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
      expect(tools.addVersion).toHaveBeenCalledTimes(3);
    });
    await looking;
    vi.useRealTimers();
    expect(lookup.buildSeen).not.toHaveBeenCalled();
    expect(told).toEqual([]);
    vi.restoreAllMocks();
  });
});

describe("a change to a saved tool", () => {
  const saved = async () => {
    const tools = repo();
    const first = await tools.addVersion({
      tool: tool(),
      label: "v1",
      kind: "created",
    });
    return { tools, first: first.version };
  };
  const change = (more: Partial<WaitingBuild> = {}) =>
    waiting({
      mode: "refine",
      label: "Changed: louder",
      review: true,
      startedAt: Date.now() + 60_000,
      ...more,
    });
  const louder = done(tool("drone-1", "Loud Drone"));
  const result = { tool: tool("drone-1", "Loud Drone"), summary: "" };

  it("waits beside the version it would replace, for Keep or Undo, and an open Workshop hears of it", async () => {
    const { tools, first } = await saved();
    const heard: string[] = [];
    const off = onToolCollected((id) => heard.push(id));
    await collect(tools, worker(change(), louder));
    off();
    expect(await tools.versions("drone-1")).toEqual([
      expect.objectContaining({ id: first.id }),
      expect.objectContaining({
        id: buildVersionId(runId),
        kind: "changed",
        replaces: first.id,
      }),
    ]);
    expect(heard).toEqual(["drone-1"]);
  });

  it("keeps an edit made while it was built, to go back to", async () => {
    const { tools, first } = await saved();
    await saveWaitingBuild(
      tools,
      change({ review: false, startedAt: first.createdAt - 1 }),
      result,
    );
    expect(await tools.versions("drone-1")).toHaveLength(2);
  });

  it("replaces the version when there is nothing to choose between", async () => {
    const { tools } = await saved();
    await saveWaitingBuild(tools, change({ review: false }), result);
    expect((await tools.versions("drone-1")).map((v) => v.id)).toEqual([
      buildVersionId(runId),
    ]);
  });

  it("doesn't bring back a tool that was deleted meanwhile, or announce it", async () => {
    const { tools } = await saved();
    await tools.trash("drone-1");
    await collect(tools, worker(change(), louder));
    expect(await tools.list()).toEqual([]);
    expect(told).toEqual([]);
  });
});

describe("a build that failed with its page closed", () => {
  const started = () =>
    startBuild(OWNER, {
      mode: "create",
      prompt: "a drone",
      model: "m",
      run: { id: runId, label: "Built: a drone", attempt: 0, review: false },
    });

  it("is told once, with what it cost", async () => {
    started();
    const lookup = worker(waiting({ status: "failed" }), {
      status: "failed",
      error: "It was interrupted.",
      code: "interrupted",
    } as RunStatus);
    await collect(repo(), lookup);
    expect(told).toEqual([
      expect.objectContaining({
        status: "failed",
        error:
          "It was interrupted. It didn't use up one of your free requests.",
      }),
    ]);
    expect(entryOfRun(OWNER, runId)?.status).toBe("failed");
    await collect(repo(), lookup);
    expect(told).toHaveLength(1);
  });

  const short = (resumable = true) =>
    worker(waiting({ status: "failed", paid: true }), {
      status: "failed",
      error: "There weren't enough credits left.",
      code: "credits_short",
      paid: true,
      resumable,
    } as RunStatus);

  const remembered = (more: Partial<PausedBuild> = {}) => {
    started();
    rememberRunningBuild(OWNER, {
      request: { mode: "create", prompt: "a drone" },
      label: "Built: a drone",
      attempt: 0,
      review: false,
      path: "/new",
      resumeRunId: runId,
      code: "credits_short",
      pausedAt: Date.now(),
      ...more,
    });
  };

  it("short of credits: the device it was started on can continue it on its page", async () => {
    remembered();
    const lookup = short();
    await collect(repo(), lookup);
    expect(loadPausedBuild(OWNER, "/new")?.resumeRunId).toBe(runId);
    expect(told).toEqual([expect.objectContaining({ page: "/new" })]);
    expect(lookup.buildSeen).toHaveBeenCalledOnce();
  });

  it("short of credits with no draft kept: Continue starts it again", async () => {
    remembered();
    await collect(repo(), short(false));
    const paused = loadPausedBuild(OWNER, "/new");
    expect(paused?.request).toMatchObject({ prompt: "a drone" });
    expect(paused?.resumeRunId).toBeUndefined();
  });

  it("short of credits: another build started since doesn't take its Continue away", async () => {
    remembered();
    remembered({ path: "/t/b/edit", resumeRunId: "run-b" });
    await collect(repo(), short());
    expect(loadPausedBuild(OWNER, "/new")?.resumeRunId).toBe(runId);
  });

  describe("a Continue", () => {
    const from = {
      resumeRunId: "run-first",
      code: "credits_short" as const,
      pausedAt: Date.now() - 60_000,
    };
    const failed = (code: string) =>
      worker(waiting({ status: "failed" }), {
        status: "failed",
        error: "It was interrupted.",
        code,
      } as RunStatus);

    it("that failed for another reason is offered again, with the draft it carried on", async () => {
      remembered({ carriedFrom: from });
      await collect(repo(), failed("interrupted"));
      expect(loadPausedBuild(OWNER, "/new")).toMatchObject({
        ...from,
        request: { prompt: "a drone" },
      });
      expect(told).toEqual([expect.objectContaining({ page: "/new" })]);
    });

    it("that was cancelled isn't", async () => {
      remembered({ carriedFrom: from });
      await collect(repo(), failed("cancelled"));
      expect(loadPausedBuild(OWNER, "/new")).toBeNull();
    });
  });

  it("short of credits: another device says where to continue, once, and leaves it for that one", async () => {
    const lookup = short();
    await collect(repo(), lookup);
    await collect(repo(), lookup);
    expect(told).toHaveLength(1);
    expect(told[0]!.error).toContain("on the device you started it on");
    expect(lookup.buildSeen).not.toHaveBeenCalled();
  });
});
