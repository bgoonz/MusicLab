// The controller without a browser: a fake iframe and window, messages delivered by hand.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Tool } from "@practice-lab/protocol";
import {
  START_ERROR_WINDOW_MS,
  SandboxController,
  didNotStartReason,
  type SandboxEvent,
} from "./controller";

it("still passes on lab.result after the tool's output passed the display limit", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const listeners: Record<string, (event: unknown) => void> = {};
  const contentWindow = { postMessage: () => {} };
  const iframe = {
    setAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dataset: {} as Record<string, string>,
    contentWindow,
  };
  vi.stubGlobal("document", { createElement: () => iframe });
  vi.stubGlobal("window", {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
  });
  const events: SandboxEvent[] = [];
  new SandboxController({
    container: { appendChild: () => {} } as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
    } as unknown as Tool,
    onEvent: (event: SandboxEvent) => events.push(event),
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  const send = (data: unknown) =>
    listeners.message!({ source: contentWindow, origin: "null", data });
  // A long session that logs a lot (in bursts under the per-second budget).
  for (let i = 0; i < 1_200; i++) {
    if (i % 200 === 0) now += 2_000;
    send({ type: "console", level: "log", message: `note ${i}` });
  }
  send({ type: "result", result: { summary: "12 of 12 correct" } });
  expect(events.filter((e) => e.kind === "console").length).toBeLessThan(1_000);
  expect(events.at(-1)).toEqual({
    kind: "result",
    result: { summary: "12 of 12 correct" },
  });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A controller on a fake frame and window; `send` delivers a message from the tool. */
function fakeController(now: () => number) {
  vi.spyOn(performance, "now").mockImplementation(now);
  const listeners: Record<string, (event: unknown) => void> = {};
  const posted: unknown[] = [];
  const contentWindow = {
    postMessage: (message: unknown) => posted.push(message),
  };
  const iframe = {
    setAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dataset: {} as Record<string, string>,
    contentWindow,
  };
  vi.stubGlobal("document", { createElement: () => iframe });
  vi.stubGlobal("window", {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
    removeEventListener: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  const events: SandboxEvent[] = [];
  new SandboxController({
    container: { appendChild: () => {} } as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool: {
      manifest: { id: "t", title: "T", permissions: [] },
    } as unknown as Tool,
    onEvent: (event: SandboxEvent) => events.push(event),
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  const send = (data: unknown) =>
    listeners.message!({ source: contentWindow, origin: "null", data });
  return { events, send, posted };
}

const cleanUp = () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
};

describe("a tool that throws while starting (E-11)", () => {
  afterEach(cleanUp);

  it("says so once when it throws before it has loaded", () => {
    const { events, send } = fakeController(() => 0);
    send({ type: "error", source: "runtime", message: "x is not defined" });
    send({ type: "error", source: "runtime", message: "y is not defined" });
    send({ type: "loaded" });
    expect(events.filter((e) => e.kind === "start-error")).toEqual([
      { kind: "start-error", message: "x is not defined" },
    ]);
    // The errors themselves still come, for the builder and page help.
    expect(events.filter((e) => e.kind === "error")).toHaveLength(2);
  });

  it("counts a throw in its first seconds, not one later or a rejected promise", () => {
    let now = 0;
    const early = fakeController(() => now);
    early.send({ type: "loaded" });
    now = START_ERROR_WINDOW_MS - 1;
    early.send({ type: "error", source: "promise", message: "fetch failed" });
    expect(early.events.some((e) => e.kind === "start-error")).toBe(false);
    early.send({ type: "error", source: "runtime", message: "boom" });
    expect(early.events.some((e) => e.kind === "start-error")).toBe(true);
    cleanUp();

    now = 0;
    const late = fakeController(() => now);
    late.send({ type: "loaded" });
    now = START_ERROR_WINDOW_MS + 1;
    late.send({ type: "error", source: "runtime", message: "boom" });
    expect(late.events.some((e) => e.kind === "start-error")).toBe(false);
  });
});

describe("plain words when the tool can't start (E-10)", () => {
  it("never names a server or a command outside development", () => {
    const text = didNotStartReason("https://sandbox.example", false);
    expect(text).toBe(
      "Check your internet connection, then press Restart tool.",
    );
    expect(text).not.toMatch(/npm|sandbox|running/);
    expect(didNotStartReason("http://localhost:5174", true)).toMatch(
      /npm run dev/,
    );
  });
});

describe("samples that didn't load (E-12)", () => {
  afterEach(cleanUp);

  it("passes the notice on once per run", () => {
    const { events, send } = fakeController(() => 0);
    send({ type: "samples-failed" });
    send({ type: "samples-failed" });
    expect(events.filter((e) => e.kind === "samples-failed")).toHaveLength(1);
  });
});
