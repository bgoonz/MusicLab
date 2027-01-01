// useGeneration without a browser: React is replaced by a single "render" (refs are plain objects,
// state is kept here, effects are collected so a test can mount and unmount), and the app's
// services by small fakes. The generator answers only when a test says so.
import { beforeEach, expect, it, vi } from "vitest";
import { GenerateRequestSchema, type Tool } from "@practice-lab/protocol";

const react = vi.hoisted(() => ({
  state: undefined as unknown,
  effects: [] as (() => void | (() => void))[],
  deps: [] as (readonly unknown[] | undefined)[],
}));

vi.mock("react", () => ({
  useRef: <T>(current: T) => ({ current }),
  useState: <T>(initial: T) => {
    react.state = initial;
    return [
      initial,
      (next: unknown) => {
        react.state =
          typeof next === "function"
            ? (next as (s: unknown) => unknown)(react.state)
            : next;
      },
    ];
  },
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
    react.effects.push(effect);
    react.deps.push(deps);
  },
}));

const visit = vi.hoisted(() => ({ key: "first" }));
vi.mock("react-router", () => ({
  useLocation: () => ({ pathname: "/new", key: visit.key }),
}));
const collected = vi.hoisted(() => [] as string[]);
vi.mock("./tool-collected", () => ({
  toolCollected: (id: string) => collected.push(id),
}));

const fake = vi.hoisted(() => ({
  ai: {} as Record<string, unknown>,
  isGuest: false,
  collectable: [] as unknown[],
  finished: [] as unknown[],
  reopened: [] as string[],
  started: 0,
  picked: 0,
}));
vi.mock("../../app/ai/ai", () => ({ useAi: () => fake.ai }));
vi.mock("../../app/services", () => ({
  useServices: () => ({
    analytics: { count: () => {} },
    user: { id: "u1", isGuest: fake.isGuest },
    auth: { idToken: async () => "t" },
  }),
}));
vi.mock("../../services/ai/builds/build-history", () => ({
  collectableBuilds: () => fake.collectable,
  finishBuild: (_owner: string, _id: string, result: unknown) =>
    fake.finished.push(result),
  heldRuns: async () => new Set(),
  holdRun: () => () => {},
  startBuild: () => ({ id: `h${++fake.started}` }),
  reopenBuild: (_owner: string, id: string) => {
    fake.reopened.push(id);
    return { id, mode: "create", startedAt: 0, run: { id: "r", attempt: 0 } };
  },
  forgetBuildRun: () => {},
  workshopPicked: () => fake.picked++,
}));
vi.mock("../../services/analytics/funnel", () => ({
  reportFunnel: () => {},
  reportFunnelOnce: () => {},
  funnelConnected: () => false,
  failureReason: () => "other",
}));
vi.mock("../../services/credits/checkout-measurement", () => ({
  measureCheckoutReturn: () => {},
  withoutOrderDetails: (s: string) => s,
}));
vi.mock("../../app/credits/checkout-measurement-deps", () => ({
  checkoutMeasurement: () => ({}),
}));
vi.mock("../../services/credits/billing", () => ({
  lookUpOrder: async () => null,
}));
vi.mock("../../services/ai/builds/generation", () => ({ FREE_API: "" }));

// A failed save is told at once here (the real one waits between its tries).
vi.mock("../../services/ai/builds/unsaved-build", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../services/ai/builds/unsaved-build")
  >()),
  saveWithRetry: (save: () => Promise<unknown>) => save(),
}));

import { loadUnsavedBuilds } from "../../services/ai/builds/unsaved-build";
import {
  savePausedBuild,
  loadPausedBuild,
  rememberRunningBuild,
} from "../../services/ai/builds/paused-build";
import { ServerError } from "../../services/credits/paid-limit";
import type { RunOutcome } from "./delivery";
import { totalCost } from "./run-cost";
import { useGeneration } from "./useGeneration";

const tool = {
  manifest: { id: "t1", title: "T" },
} as unknown as Tool;

/** Each generate call, to be answered (or cancelled through its signal). */
let calls: {
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
  signal: AbortSignal;
}[];

function setup() {
  calls = [];
  const watchers: ((outcome: RunOutcome) => void)[] = [];
  const deps = {
    save: vi.fn(async () => tool),
    show: vi.fn(),
    watch: vi.fn((onSettled: (typeof watchers)[number]) => {
      watchers.push(onSettled);
    }),
    linkCreated: vi.fn(async (_toolId: string, _link: object) => false),
    picturesUsed: vi.fn(),
  };
  const generator = {
    kind: "key",
    runStatus: async () => ({ status: "running" }),
    generate: vi.fn(
      (_request: unknown, _onEvent: unknown, signal: AbortSignal) =>
        new Promise((resolve, reject) => {
          signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
          calls.push({ resolve, reject, signal });
        }),
    ),
  };
  fake.ai = {
    toolGenerator: () => generator,
    askForAi: () => {},
    model: "auto",
    effort: "medium",
    payer: "free",
    payers: { build: "free", fix: "free", assist: "free" },
    runLookup: () => null,
    refreshFree: () => {},
    ready: false,
    toolSource: "none",
  };
  react.effects = [];
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the hook under test, run on this file's stand-in for React
  const generation = useGeneration(deps);
  return { generation, deps, watchers, generator };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const state = () => react.state as { busy: boolean; error?: string };
const storage = new Map<string, string>();
const runningKey = "practice-lab:running-build:u1";

beforeEach(() => {
  storage.clear();
  fake.collectable = [];
  fake.finished = [];
  fake.reopened = [];
  fake.started = 0;
  fake.isGuest = false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
  vi.stubGlobal("location", { pathname: "/new", search: "", hash: "" });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: () => {},
    removeEventListener: () => {},
  });
});

it("a request that replaces a running one doesn't end as 'Cancelled.' or lose its running record", async () => {
  const { generation } = setup();
  generation.create("first");
  generation.create("second");
  await flush();
  expect(calls[0]!.signal.aborted).toBe(true);
  // The second request is still running: the first one's end doesn't cover it.
  expect(state()).toMatchObject({ busy: true });
  expect(state().error).toBeUndefined();
  expect(storage.has(runningKey)).toBe(true);
  // Pressing Cancel still says so.
  generation.cancel();
  await flush();
  expect(state()).toMatchObject({ busy: false, error: "Cancelled." });
  expect(storage.has(runningKey)).toBe(false);
});

it("asks again when the request just cancelled still holds the credits, and only then", async () => {
  vi.useFakeTimers();
  try {
    const { generation, generator } = setup();
    const busy = () => new ServerError("Another is still running.", "busy");
    generation.create("first");
    await vi.advanceTimersByTimeAsync(0);
    generation.cancel();
    await vi.advanceTimersByTimeAsync(0);
    generation.create("second");
    await vi.advanceTimersByTimeAsync(0);
    calls[1]!.reject(busy());
    await vi.advanceTimersByTimeAsync(2_000);
    expect(generator.generate).toHaveBeenCalledTimes(3);
    expect(state()).toMatchObject({ busy: true });
    // Long after a Cancel, it is another request that is in the way.
    await vi.advanceTimersByTimeAsync(60_000);
    calls[2]!.reject(busy());
    await vi.advanceTimersByTimeAsync(2_000);
    expect(generator.generate).toHaveBeenCalledTimes(3);
    expect(state()).toMatchObject({ busy: false });
  } finally {
    vi.useRealTimers();
  }
});

it("an automatic fix doesn't stop a request the musician started meanwhile", async () => {
  const { generation, watchers, generator } = setup();
  generation.create("first");
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(watchers).toHaveLength(1);
  generation.create("second");
  watchers[0]!({ status: "errors", errors: ["Boom"] });
  await flush();
  expect(generator.generate).toHaveBeenCalledTimes(2);
  expect(calls[1]!.signal.aborted).toBe(false);
  expect(state()).toMatchObject({ busy: true });
});

it("delivering a build keeps a paused build that belongs to another page", async () => {
  const paused = {
    request: { mode: "create", prompt: "other" },
    label: "Built: other",
    attempt: 0,
    review: false,
    path: "/t/other/edit",
    code: "credits_short",
    pausedAt: Date.now(),
  } as Parameters<typeof savePausedBuild>[1];
  savePausedBuild("u1", paused);
  const { generation } = setup();
  generation.create("here");
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(loadPausedBuild("u1", "/t/other/edit")).not.toBeNull();
  // One on the page the build was started on is replaced by it.
  savePausedBuild("u1", { ...paused, path: "/new" });
  generation.create("again");
  calls[1]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(loadPausedBuild("u1", "/new")).toBeNull();
});

const forStep = { lessonId: "l1", itemId: "i1", lessonTitle: "Tuesday" };

/** A build that ran short of credits partway, kept on the page the test is on. */
const ranShort = {
  request: { mode: "create", prompt: "a drone" },
  label: "Built: a drone",
  attempt: 0,
  review: false,
  path: "/new",
  resumeRunId: "run-1",
  code: "credits_short",
  pausedAt: Date.now(),
} as Parameters<typeof savePausedBuild>[1];

it("a Continue that fails keeps the paused build, its draft included", async () => {
  savePausedBuild("u1", ranShort);
  const { generation, generator } = setup();
  generation.continuePaused();
  expect(generator.generate.mock.calls[0]![0]).toMatchObject({
    prompt: "a drone",
    resume: "run-1",
  });
  calls[0]!.reject(new ServerError("Practice Lab is restarting. Try again."));
  await flush();
  expect(state()).toMatchObject({
    busy: false,
    paused: true,
    error: "Practice Lab is restarting. Try again.",
  });
  expect(loadPausedBuild("u1", "/new")).toEqual(ranShort);
  // The next Continue works, and then nothing is left to continue.
  generation.continuePaused();
  calls[1]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(loadPausedBuild("u1", "/new")).toBeNull();
});

it("a build for a lesson's plan keeps its step when it stops for credits, and is linked once continued", async () => {
  const { generation, deps } = setup();
  generation.create("a drone", "My notes", undefined, forStep);
  calls[0]!.reject(new ServerError("Out of credits.", "credits_short"));
  await flush();
  expect(deps.linkCreated).not.toHaveBeenCalled();
  // Back from paying: another page of the same address, which knows nothing of the lesson.
  const back = setup();
  back.generation.continuePaused();
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(back.deps.linkCreated.mock.calls).toEqual([["t1", forStep]]);
});

it("replacing the build that was in the way of a Continue still carries on from the draft", async () => {
  savePausedBuild("u1", ranShort);
  const { generation, generator } = setup();
  generation.continuePaused();
  calls[0]!.reject(
    new ServerError("You already have one running.", undefined, true),
  );
  await flush();
  // Replace is offered (the paused build's bar has no Replace), and nothing is lost by a reload.
  expect(state()).toMatchObject({ replaceable: true });
  expect(state()).not.toHaveProperty("paused");
  expect(loadPausedBuild("u1", "/new")).toEqual(ranShort);
  generation.replaceRunning();
  expect(generator.generate.mock.calls[1]![0]).toMatchObject({
    resume: "run-1",
  });
});

/** Opens the Workshop with this run left from before a reload, and what the Worker says became of it. */
async function reopenWith(status: object, run: object = {}) {
  const { deps, generator } = setup();
  Object.assign(generator, { kind: "free", runStatus: async () => status });
  Object.assign(fake.ai, { ready: true, runLookup: () => generator });
  fake.collectable = [
    {
      id: "h1",
      mode: "create",
      startedAt: Date.now(),
      run: { id: "run-2", attempt: 0, ...run },
    },
  ];
  fake.picked = 0;
  react.effects = [];
  // eslint-disable-next-line react-hooks/rules-of-hooks -- as in setup
  useGeneration(deps);
  for (const effect of react.effects) effect();
  await flush();
  await flush();
  return deps;
}
const continued = {
  ...ranShort,
  resumeRunId: "run-2",
  carriedFrom: {
    resumeRunId: "run-1",
    code: "credits_short",
    pausedAt: ranShort.pausedAt,
  },
} as typeof ranShort;
const interrupted = {
  status: "failed",
  error: "It was interrupted.",
  code: "interrupted",
};

it.each([{}, { saved: true }])(
  "a build for a lesson's plan is linked when it is collected after a reload (%o), another one isn't",
  async (saved) => {
    const status = {
      status: "done",
      event: { type: "tool", tool, summary: "" },
      ...saved,
    };
    const deps = await reopenWith(status, { lessonLink: forStep });
    expect(deps.linkCreated.mock.calls).toEqual([["t1", forStep]]);
    const other = await reopenWith(status);
    expect(other.linkCreated).not.toHaveBeenCalled();
  },
);

it("a Continue remembers what it carries on, for when its page closes", async () => {
  savePausedBuild("u1", ranShort);
  const { generation } = setup();
  generation.continuePaused();
  expect(JSON.parse(storage.get(runningKey)!)).toMatchObject([
    { carriedFrom: { resumeRunId: "run-1", code: "credits_short" } },
  ]);
});

it("a Continue that failed while its page was closed is offered again, its draft included", async () => {
  rememberRunningBuild("u1", continued);
  await reopenWith(interrupted);
  expect(state()).toMatchObject({ busy: false, paused: true });
  expect(loadPausedBuild("u1", "/new")).toEqual(ranShort);
  // The older builds left running needn't wait for this page to be left.
  expect(fake.picked).toBe(1);
});

it("one collected on another tool's page says where its Continue is, instead of offering one that does nothing", async () => {
  rememberRunningBuild("u1", { ...continued, path: "/t/a/edit" });
  await reopenWith(interrupted);
  expect(state()).not.toHaveProperty("paused");
  expect(loadPausedBuild("u1", "/t/a/edit")).not.toBeNull();
  expect(fake.finished).toEqual([
    expect.objectContaining({ page: "/t/a/edit", away: true }),
  ]);
});

it("a Continue the musician cancels isn't offered again", async () => {
  savePausedBuild("u1", ranShort);
  const { generation } = setup();
  generation.continuePaused();
  generation.cancel();
  await flush();
  expect(loadPausedBuild("u1", "/new")).toBeNull();
});

it("a build that finishes after the Workshop closed is saved but not shown or watched", async () => {
  const { generation, deps } = setup();
  const cleanups = react.effects.map((effect) => effect());
  generation.create("first");
  for (const cleanup of cleanups) if (typeof cleanup === "function") cleanup();
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(deps.save).toHaveBeenCalledTimes(1);
  expect(deps.show).not.toHaveBeenCalled();
  expect(deps.watch).not.toHaveBeenCalled();
  // Said also while another Workshop is open, which reads the tool again (bug hunt, round 13).
  expect(fake.finished).toEqual([
    expect.objectContaining({ status: "done", toolId: "t1", away: true }),
  ]);
  expect(collected).toEqual(["t1"]);
});

it("a build that runs out of credits after the Workshop closed says where its Continue is", async () => {
  const { generation } = setup();
  const cleanups = react.effects.map((effect) => effect());
  generation.create("first");
  for (const cleanup of cleanups) if (typeof cleanup === "function") cleanup();
  calls[0]!.reject(
    new ServerError("Not enough credits.", "credits_short", false),
  );
  await flush();
  expect(fake.finished).toEqual([
    expect.objectContaining({ status: "failed", page: "/new", away: true }),
  ]);
});

it("looks for a paused build at each visit, also to the page already open", () => {
  const pausedEffect = () => {
    react.deps = [];
    setup();
    const i = react.deps.findIndex((deps) => deps?.includes("/new"));
    return { deps: react.deps[i], run: react.effects[i]! };
  };
  const before = pausedEffect();
  before.run();
  expect(state()).not.toHaveProperty("paused");
  savePausedBuild("u1", ranShort);
  // "Open" in the notice: the same address, another visit, so React runs the effect again.
  visit.key = "second";
  const after = pausedEffect();
  visit.key = "first";
  expect(after.deps).not.toEqual(before.deps);
  after.run();
  expect(state()).toMatchObject({ busy: false, paused: true });
});

it("keeps a build whose save failed for the page it was started on (10-10)", async () => {
  const { generation, deps } = setup();
  generation.create("first");
  vi.stubGlobal("location", { pathname: "/calendar", search: "", hash: "" });
  deps.save.mockRejectedValueOnce(new Error("offline"));
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(loadUnsavedBuilds("u1", "/calendar")).toHaveLength(0);
  expect(loadUnsavedBuilds("u1", "/new")).toHaveLength(1);
  expect(fake.finished).toEqual([
    expect.objectContaining({ status: "failed", page: "/new" }),
  ]);
});

it("a build that waits to be saved outlives the ones after it, until it is saved itself", async () => {
  const { generation, deps } = setup();
  const waiting = () =>
    loadUnsavedBuilds("u1", "/new").map((kept) => kept.run.label);
  generation.create("first");
  deps.save.mockRejectedValueOnce(new Error("offline"));
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  generation.create("second");
  calls[1]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(waiting()).toEqual(["Built: first"]);
  generation.create("third");
  deps.save.mockRejectedValueOnce(new Error("offline"));
  calls[2]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(waiting()).toEqual(["Built: first", "Built: third"]);
  // Save again is about the newest, then the one before it.
  generation.saveAgain();
  await flush();
  expect(waiting()).toEqual(["Built: first"]);
  generation.saveAgain();
  await flush();
  expect(waiting()).toEqual([]);
});

it("a build that had nothing to carry on from starts again, and isn't said to carry on", async () => {
  const { generation, generator } = setup();
  generation.create("a drone");
  calls[0]!.reject(
    new ServerError("Not enough credits.", "credits_short", false, false),
  );
  await flush();
  expect(state()).toMatchObject({ paused: true });
  expect(loadPausedBuild("u1", "/new")).not.toHaveProperty("resumeRunId");
  generation.continuePaused();
  expect(generator.generate.mock.calls[1]![0]).not.toHaveProperty("resume");
});

it("collects a build that had already finished when it was cancelled", async () => {
  const { generation, generator, deps } = setup();
  const done = {
    status: "done",
    event: { type: "tool", tool, summary: "Done." },
  };
  Object.assign(generator, {
    cancelRun: async () => false,
    runStatus: async () => done,
  });
  fake.ai.runLookup = () => generator;
  generation.create("first");
  generation.cancel();
  await flush();
  await flush();
  expect(fake.reopened).toEqual(["h1"]);
  expect(deps.save).toHaveBeenCalledTimes(1);
  expect(state()).toMatchObject({ busy: false, summary: "Done." });
});

it("Cancel while a finished build is being saved doesn't save it twice", async () => {
  const { generation, generator, deps } = setup();
  const done = {
    status: "done",
    event: { type: "tool", tool, summary: "Done." },
  };
  const cancelRun = vi.fn(async () => false);
  Object.assign(generator, { cancelRun, runStatus: async () => done });
  fake.ai.runLookup = () => generator;
  let saved = () => {};
  deps.save.mockImplementation(
    () => new Promise((resolve) => (saved = () => resolve(tool))),
  );
  generation.create("first");
  await flush();
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(deps.save).toHaveBeenCalledTimes(1);
  generation.cancel();
  await flush();
  saved();
  await flush();
  await flush();
  expect(cancelRun).not.toHaveBeenCalled();
  expect(fake.reopened).toEqual([]);
  expect(deps.save).toHaveBeenCalledTimes(1);
});

it("keeps a build cancelled offline to be asked about, instead of losing it", async () => {
  vi.stubGlobal("window", { addEventListener: () => {} });
  try {
    const { generation, generator } = setup();
    Object.assign(generator, { cancelRun: async () => null });
    generation.create("first");
    vi.stubGlobal("navigator", { onLine: false });
    generation.cancel();
    await flush();
    expect(fake.reopened).toEqual(["h1"]);
    expect(state().error).toBe("Cancelled.");
  } finally {
    vi.unstubAllGlobals();
  }
});

const picture = "data:image/jpeg;base64,QUJD";

it("lets go of the pictures once a build made something from them, and not when it failed (10-8)", async () => {
  const { generation, deps } = setup();
  generation.create("like this", undefined, [picture]);
  calls[0]!.reject(new ServerError("Practice Lab is restarting. Try again."));
  await flush();
  expect(deps.picturesUsed).not.toHaveBeenCalled();
  generation.create("like this", undefined, [picture]);
  calls[1]!.resolve({ tool, summary: "Done." });
  await flush();
  expect(deps.picturesUsed).toHaveBeenCalledExactlyOnceWith([picture]);
});

it("says plainly that a request or its lesson notes are too long, and sends nothing (10-19)", () => {
  const { generation, generator } = setup();
  generation.create("x".repeat(4_001));
  expect(state().error).toBe(
    "Your request can have up to 4,000 characters. This has 4,001: shorten it and try again.",
  );
  generation.create("a drone", "x".repeat(30_001));
  expect(state().error).toMatch(/^Lesson notes can have up to 30,000/);
  expect(generator.generate).not.toHaveBeenCalled();
  // The Worker says the same, and spaces around a request don't count.
  const parse = (prompt: string) =>
    GenerateRequestSchema.safeParse({ mode: "create", prompt });
  expect(parse(`${"x".repeat(4_000)} \n`).success).toBe(true);
  expect(parse("x".repeat(4_001)).error?.issues[0]?.message).toBe(
    "Your request can have up to 4,000 characters.",
  );
});

it("adds an automatic fix's cost to its build's, and starts again for the next request (10-4)", async () => {
  const { generation, watchers } = setup();
  const paid = (credits: number) => ({
    paid: true,
    credits,
    chargedMicro: credits * 1000,
    balanceCredits: 500 - credits,
  });
  const costs = () => react.state as Parameters<typeof totalCost>[0];
  generation.create("first");
  calls[0]!.resolve({ tool, summary: "Done.", cost: paid(30) });
  await flush();
  watchers[0]!({ status: "errors", errors: ["Boom"] });
  calls[1]!.resolve({ tool, summary: "Fixed.", cost: paid(12) });
  await flush();
  expect(totalCost(costs())).toMatchObject({
    credits: 42,
    chargedMicro: 42_000,
    balanceCredits: 488,
  });
  generation.create("second");
  calls[2]!.resolve({ tool, summary: "Done.", cost: paid(7) });
  await flush();
  expect(totalCost(costs())).toMatchObject({ credits: 7 });
});

it("a build our free budget finished has free automatic fixes, one after the other", async () => {
  const { generation, watchers, generator } = setup();
  const sent = (n: number) => generator.generate.mock.calls[n]![0];
  generation.create("first");
  expect(sent(0)).not.toHaveProperty("payWith");
  calls[0]!.resolve({
    tool,
    summary: "Done.",
    cost: { paid: true, credits: 30, chargedMicro: 1, finishedFree: true },
  });
  await flush();
  watchers[0]!({ status: "errors", errors: ["Boom"] });
  expect(sent(1)).toMatchObject({ mode: "repair", payWith: "free" });
  calls[1]!.resolve({ tool, summary: "Fixed.", cost: { paid: false } });
  await flush();
  watchers[1]!({ status: "errors", errors: ["Boom"] });
  expect(sent(2)).toMatchObject({ mode: "repair", payWith: "free" });
});

it("asks for the free budget's own generator for a fix it owes, whoever is set to pay", async () => {
  const { generation, watchers } = setup();
  generation.create("first");
  calls[0]!.resolve({
    tool,
    summary: "Done.",
    cost: { paid: true, credits: 30, chargedMicro: 1, finishedFree: true },
  });
  await flush();
  const toolGenerator = vi.fn(() => null);
  Object.assign(fake.ai, { toolGenerator });
  watchers[0]!({ status: "errors", errors: ["Boom"] });
  expect(toolGenerator.mock.calls).toEqual([["fix", true]]);
});

it("sends a fix on the fix's own purse", () => {
  const { generation } = setup();
  const toolGenerator = vi.fn(() => null);
  Object.assign(fake.ai, { toolGenerator });
  generation.fix(["Boom"], { base: tool });
  generation.create("a drone");
  expect(toolGenerator.mock.calls).toEqual([["fix"], ["build"]]);
});

it.each(["create", "fix"])(
  "a visitor whose browser Google's check turns away hears that, and gets no card (%s)",
  async (what) => {
    fake.isGuest = true;
    const { generation } = setup();
    const askForAi = vi.fn();
    Object.assign(fake.ai, { askForAi, freeOffer: { pool: { perDay: 2 } } });
    if (what === "fix") generation.fix(["Boom"], { base: tool });
    else generation.create("a drone");
    await flush();
    calls[0]!.reject(new ServerError("Reload the page.", "app_check"));
    await flush();
    expect(state()).toEqual({
      busy: false,
      notice: expect.stringMatching(
        /^Your browser couldn't be checked.*Reload the page, try another browser, or sign in/,
      ) as string,
    });
    expect(askForAi).not.toHaveBeenCalled();
  },
);

it.each([
  [true, "signed_out", /can't be fixed for free right now.*Sign in/],
  [false, "used_up", /can't be fixed for free right now.*Buy credits/],
])(
  "a free fix the month's pool has no room for gets a plain word, not an error or a card (signed out: %s)",
  async (isGuest, code, words) => {
    fake.isGuest = isGuest;
    const { generation, generator } = setup();
    const askForAi = vi.fn();
    Object.assign(fake.ai, { askForAi, freeOffer: { pool: { perDay: 2 } } });
    generation.fix(["Boom"], { base: tool });
    await flush();
    calls[0]!.reject(new ServerError("Buy credits.", code));
    await flush();
    const told = {
      busy: false,
      notice: expect.stringMatching(words) as string,
    };
    expect(state()).toEqual(told);

    // The same when the app already knows: nothing is sent.
    if (isGuest) {
      Object.assign(fake.ai, { toolGenerator: () => null });
      generation.fix(["Boom"], { base: tool });
      expect(state()).toEqual(told);
      expect(generator.generate).toHaveBeenCalledTimes(1);
    }
    expect(askForAi).not.toHaveBeenCalled();

    // A new build is still asked about as before.
    generation.create("a drone");
    if (isGuest) expect(askForAi).toHaveBeenCalledTimes(1);
  },
);

it.each([
  ["", "/new", 1],
  [", and stays on another tool's page if that is open", "/t/b/edit", 0],
])(
  "collects a build from before a reload when nothing can pay right now%s (10-5)",
  async (_, here, shown) => {
    const { deps } = setup();
    vi.stubGlobal("location", { pathname: here, search: "", hash: "" });
    const runLookup = vi.fn(() => ({
      kind: "free",
      runStatus: async () => ({
        status: "done",
        event: {
          type: "tool",
          tool,
          summary: "Done.",
          cost: { paid: true, credits: 30, chargedMicro: 1 },
        },
      }),
    }));
    // Its own hold took the balance below what a new request needs.
    Object.assign(fake.ai, {
      ready: true,
      toolSource: "none",
      toolGenerator: () => null,
      runLookup,
    });
    fake.collectable = [
      {
        id: "h1",
        mode: "create",
        prompt: "a drone",
        startedAt: 5,
        run: {
          id: "run-1",
          label: "Built: a drone",
          attempt: 0,
          review: false,
          sentTo: "free",
          startedOn: "/new",
        },
      },
    ];
    react.effects = [];

    useGeneration(deps);
    for (const effect of react.effects) effect();
    await flush();
    expect(runLookup).toHaveBeenLastCalledWith("free");
    expect(deps.save).toHaveBeenCalledWith(
      tool,
      "Built: a drone",
      "created",
      expect.objectContaining({ startedAt: 5 }),
    );
    expect(fake.finished).toEqual([
      expect.objectContaining({ status: "done" }),
    ]);
    expect(deps.show).toHaveBeenCalledTimes(shown);
  },
);

it("offline, says so at once instead of waiting for a build that was never sent", async () => {
  const { generation, generator } = setup();
  vi.stubGlobal("navigator", { onLine: false });
  generation.create("a drone");
  await flush();
  expect(generator.generate).not.toHaveBeenCalled();
  expect(fake.started).toBe(0);
  expect(state()).toEqual({
    busy: false,
    error: "You're offline. Connect to the internet, then try again.",
  });
  vi.unstubAllGlobals();
});

/** A hosted build: the Worker says when it no longer needs the page, and hears when the app has it. */
function hostedSetup() {
  const made = setup();
  const buildSeen = vi.fn(async () => {});
  Object.assign(made.generator, { kind: "free", buildSeen });
  const hosted = () =>
    (made.generator.generate.mock.lastCall![1] as (e: unknown) => void)({
      type: "hosted",
    });
  return { ...made, buildSeen, hosted };
}
const closing = () => (react.state as { closing?: string }).closing;

it("says the page may be closed only once the Worker has the build, and tells it when the build is saved", async () => {
  const { generation, generator, deps, buildSeen, hosted } = hostedSetup();
  generation.create("a drone");
  await flush();
  expect(generator.generate.mock.calls[0]![0]).toMatchObject({
    keep: { label: "Built: a drone", review: false },
  });
  expect(closing()).toBeUndefined();
  hosted();
  expect(closing()).toBe("fine");
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  const { runId } = (generator.generate.mock.lastCall as unknown[])[3] as {
    runId: string;
  };
  // One version whoever saves it: this page, or another device.
  expect(deps.save.mock.calls[0]).toEqual([
    tool,
    "Built: a drone",
    "created",
    expect.objectContaining({ versionId: `run-${runId}` }),
  ]);
  expect(buildSeen).toHaveBeenCalledExactlyOnceWith(runId);
});

it("tells the Worker nothing when it couldn't save the build, or only lost touch with it", async () => {
  const { generation, deps, buildSeen, hosted } = hostedSetup();
  deps.save.mockRejectedValueOnce(new Error("offline"));
  generation.create("a drone");
  hosted();
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  generation.create("another");
  hosted();
  generation.cancel();
  await flush();
  expect(buildSeen).not.toHaveBeenCalled();
  generation.create("a third");
  hosted();
  calls[2]!.reject(new ServerError("The AI couldn't build that."));
  await flush();
  expect(buildSeen).toHaveBeenCalledOnce();
});

it("doesn't save again what another device saved and may have changed", async () => {
  fake.collectable = [
    {
      id: "h1",
      mode: "create",
      prompt: "a drone",
      startedAt: Date.now(),
      run: { id: "r1", label: "Built: a drone", attempt: 0, review: false },
    },
  ];
  const { deps, generator } = setup();
  fake.ai.ready = true;
  fake.ai.runLookup = () => ({
    ...generator,
    kind: "free",
    runStatus: async () => ({
      status: "done",
      saved: true,
      event: { type: "tool", tool, summary: "" },
    }),
  });
  react.effects = [];
  useGeneration(deps);
  for (const effect of react.effects) effect();
  await flush();
  await flush();
  expect(deps.save).not.toHaveBeenCalled();
  expect(fake.finished).toEqual([
    { status: "done", toolId: "t1", title: "T", away: false },
  ]);
});

it("on your own key, says the page has to stay open", async () => {
  const { generation, generator } = setup();
  generator.kind = "browser";
  generation.create("a drone");
  await flush();
  expect(closing()).toBe("loses");
});

it("when free AI can't pay and your own key takes over, says the page has to stay open", async () => {
  const { generation, generator, buildSeen } = hostedSetup();
  generation.create("a drone");
  await flush();
  const options = (generator.generate.mock.lastCall as unknown[])[3] as {
    onOwnKey: () => void;
  };
  options.onOwnKey();
  expect(closing()).toBe("loses");
  calls[0]!.resolve({ tool, summary: "Done." });
  await flush();
  // The Worker never had it.
  expect(buildSeen).not.toHaveBeenCalled();
});

it("on your own key, asks for what the AI is thinking only when the Worker's switch says so", async () => {
  const { generation, generator } = setup();
  generator.kind = "browser";
  const asked = () =>
    (generator.generate.mock.lastCall as unknown[])[3] as {
      thinking?: boolean;
    };
  generation.create("a drone");
  await flush();
  expect(asked().thinking).toBeUndefined();
  fake.ai.freeOffer = { thinking: true };
  generation.create("another drone");
  await flush();
  expect(asked().thinking).toBe(true);
});
