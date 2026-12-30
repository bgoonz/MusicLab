// useGeneration without a browser: React is replaced by a single "render" (refs are plain objects,
// state is kept here, effects are collected so a test can mount and unmount), and the app's
// services by small fakes. The generator answers only when a test says so.
import { beforeEach, expect, it, vi } from "vitest";
import type { Tool } from "@practice-lab/protocol";

const react = vi.hoisted(() => ({
  state: undefined as unknown,
  effects: [] as (() => void | (() => void))[],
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
  useEffect: (effect: () => void | (() => void)) => {
    react.effects.push(effect);
  },
}));

const fake = vi.hoisted(() => ({ ai: {} as Record<string, unknown> }));
vi.mock("../app/ai/ai", () => ({ useAi: () => fake.ai }));
vi.mock("../app/services", () => ({
  useServices: () => ({
    analytics: { count: () => {} },
    user: { id: "u1", isGuest: false },
    auth: { idToken: async () => "t" },
  }),
}));
vi.mock("../services/ai/build-history", () => ({
  collectableBuilds: () => [],
  finishBuild: () => {},
  heldRuns: async () => new Set(),
  holdRun: () => () => {},
  startBuild: () => ({ id: "h1" }),
}));
vi.mock("../services/analytics/funnel", () => ({
  reportFunnel: () => {},
  reportFunnelOnce: () => {},
  funnelConnected: () => false,
  failureReason: () => "other",
}));
vi.mock("../services/credits/checkout-measurement", () => ({
  measureCheckoutReturn: () => {},
  withoutOrderDetails: (s: string) => s,
}));
vi.mock("../app/credits/checkout-measurement-deps", () => ({
  checkoutMeasurement: () => ({}),
}));
vi.mock("../services/credits/billing", () => ({ lookUpOrder: async () => null }));
vi.mock("../services/ai/generation", () => ({ FREE_API: "" }));

import { savePausedBuild, loadPausedBuild } from "../services/ai/paused-build";
import { ServerError } from "../services/credits/paid-limit";
import type { RunOutcome } from "./delivery";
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
    linkCreated: vi.fn(async () => false),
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
});
