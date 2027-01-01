import { beforeEach, expect, it, vi } from "vitest";
import {
  PAUSED_KEEP_MS,
  clearPausedBuild,
  forgetPausedBuild,
  forgetRunningBuild,
  loadPausedBuild,
  rememberRunningBuild,
  runningBuild,
  savePausedBuild,
  type PausedBuild,
} from "./paused-build";

let room = Infinity;
beforeEach(() => {
  room = Infinity;
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    removeItem: (key: string) => kept.delete(key),
    setItem: (key: string, value: string) => {
      if (value.length > room) throw new Error("QuotaExceededError");
      kept.set(key, value);
    },
  });
});

const paused = (path: string, more: object = {}) =>
  ({
    request: { mode: "create", prompt: `for ${path}` },
    label: "Built",
    attempt: 0,
    review: false,
    path,
    code: "credits_short",
    pausedAt: Date.now(),
    ...more,
  }) as PausedBuild;

it("each page keeps its own paused build", () => {
  savePausedBuild("u", paused("/t/a/edit", { resumeRunId: "run-a" }));
  savePausedBuild("u", paused("/t/b/edit"));
  expect(loadPausedBuild("u", "/t/a/edit")?.resumeRunId).toBe("run-a");
  // Stopped again on the same page: the newer one takes its place.
  savePausedBuild("u", paused("/t/a/edit", { resumeRunId: "run-c" }));
  expect(loadPausedBuild("u", "/t/a/edit")?.resumeRunId).toBe("run-c");
  clearPausedBuild("u", "/t/a/edit");
  expect(loadPausedBuild("u", "/t/a/edit")).toBeNull();
  expect(loadPausedBuild("u", "/t/b/edit")).not.toBeNull();
});

it("reads the single one kept by an earlier version, and drops one a day old", () => {
  localStorage.setItem(
    "practice-lab:paused-build:u",
    JSON.stringify(paused("/new")),
  );
  expect(loadPausedBuild("u", "/new")).not.toBeNull();
  expect(
    loadPausedBuild("u", "/new", Date.now() + PAUSED_KEEP_MS + 1),
  ).toBeNull();
  savePausedBuild("u", paused("/t/b/edit"));
  expect(loadPausedBuild("u", "/new")).not.toBeNull();
});

it("short of room, the oldest pictures go first and every request stays", () => {
  const images = ["x".repeat(1000)];
  const request = { mode: "create", prompt: "p", images };
  savePausedBuild("u", paused("/t/a/edit", { request }));
  room = 1800;
  savePausedBuild("u", paused("/t/b/edit", { request }));
  expect(loadPausedBuild("u", "/t/a/edit")?.request).toEqual({
    mode: "create",
    prompt: "p",
  });
  expect(loadPausedBuild("u", "/t/b/edit")?.request).toEqual(request);
});

it("a page's earlier build with a draft of its own waits behind the newer one", () => {
  savePausedBuild(
    "u",
    paused("/new", { resumeRunId: "run-a", pausedAt: Date.now() - 2 }),
  );
  savePausedBuild("u", paused("/new", { resumeRunId: "run-b" }));
  const newer = loadPausedBuild("u", "/new")!;
  expect(newer.resumeRunId).toBe("run-b");
  forgetPausedBuild("u", newer);
  expect(loadPausedBuild("u", "/new")?.resumeRunId).toBe("run-a");
  // Another build asked for before it stopped doesn't replace it; one asked for after does.
  clearPausedBuild("u", "/new", Date.now() - 1000);
  expect(loadPausedBuild("u", "/new")).not.toBeNull();
  clearPausedBuild("u", "/new", Date.now());
  expect(loadPausedBuild("u", "/new")).toBeNull();
});

it("remembers each running build until it ends", () => {
  rememberRunningBuild("u", paused("/new", { resumeRunId: "run-a" }));
  rememberRunningBuild("u", paused("/new", { resumeRunId: "run-b" }));
  forgetRunningBuild("u", "run-b");
  expect(runningBuild("u", "run-a")).not.toBeNull();
  expect(runningBuild("u", "run-b")).toBeNull();
});
