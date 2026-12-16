// The controller without a browser: a fake iframe and window, messages delivered by hand.
import { expect, it, vi } from "vitest";
import type { Tool } from "@practice-lab/protocol";
import { SandboxController, type SandboxEvent } from "./controller";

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
