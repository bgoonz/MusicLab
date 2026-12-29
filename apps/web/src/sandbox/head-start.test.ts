// Taking over a frame the page started before the app (head-start.ts), without a browser.
import { readFileSync } from "node:fs";
import { canHeadStart } from "../../prerender.ts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Tool } from "@practice-lab/protocol";
import { SandboxController, type SandboxEvent } from "./controller";
import type { HeadStart } from "./head-start";

const tool = {
  manifest: { id: "t", title: "T", permissions: [] },
  html: "<p>hi</p>",
} as unknown as Tool;

function start(change: (init: Record<string, unknown>) => void = () => {}) {
  const posted: { type: string }[] = [];
  const frameOf = () => ({
    setAttribute: () => {},
    removeAttribute: vi.fn(),
    addEventListener: () => {},
    removeEventListener: () => {},
    remove: vi.fn(),
    dataset: {} as Record<string, string>,
    contentWindow: {
      postMessage: (message: { type: string }) => posted.push(message),
    },
  });
  const early = frameOf();
  const made = frameOf();
  const createElement = vi.fn(() => made);
  vi.stubGlobal("document", { createElement });
  const init: Record<string, unknown> = {
    type: "init",
    tool,
    theme: "light",
    output: { kind: "something else" },
    mediaOpen: true,
    mediaSession: true,
  };
  change(init);
  const stop = vi.fn();
  const headStart = {
    frame: early,
    init,
    port: null,
    saved: null,
    loads: 1,
    stop,
    messages: [
      { data: { type: "loaded" }, origin: "null" },
      { data: { type: "size", height: 480 }, origin: "null" },
      { data: { type: "result", result: { reps: 3 } }, origin: "null" },
    ],
  } as unknown as HeadStart;
  const page = {
    __headStart: headStart as HeadStart | undefined,
    addEventListener: () => {},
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
  };
  vi.stubGlobal("window", page);
  const container = { appendChild: vi.fn(), moveBefore: vi.fn() };
  const events: SandboxEvent[] = [];
  const controller = new SandboxController({
    container: container as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool,
    theme: "dark",
    onEvent: (event: SandboxEvent) => events.push(event),
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  return { controller, container, events, posted, early, made, page, stop };
}

describe("a tool the page started before the app", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is taken over: moved, not loaded, and what it said meanwhile is heard in order", async () => {
    const { controller, container, events, posted, early, page, stop } =
      start();
    expect(container.moveBefore).toHaveBeenCalledWith(early, null);
    expect(container.appendChild).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalled();
    expect(page.__headStart).toBeUndefined();
    // Not before the page has its controller: what a tool says can need it.
    expect(events).toEqual([]);
    await Promise.resolve();
    expect(controller.status).toBe("running");
    expect(events.map((event) => event.kind)).toEqual([
      "status",
      "size",
      "result",
    ]);
    // It has its start message; what may have changed since is sent again.
    expect(posted.map((message) => message.type)).toEqual(["theme", "input"]);
  });

  it("doesn't mind whether the note service had answered yet", () => {
    const { container, early } = start((init) => (init.mediaParts = true));
    expect(container.moveBefore).toHaveBeenCalledWith(early, null);
  });

  it("isn't given to a tool that asks about the note service", () => {
    const song = readFileSync("templates/song-studio.html", "utf8");
    const metronome = readFileSync("templates/standard-metronome.html", "utf8");
    expect(canHeadStart(song)).toBe(false);
    expect(canHeadStart(metronome)).toBe(true);
  });

  it.each([
    [
      "the tool differs",
      (init: Record<string, unknown>) =>
        (init.tool = { ...tool, html: "<p>old</p>" }),
    ],
    [
      "it got settings the app wouldn't give",
      (init: Record<string, unknown>) => (init.settings = { bpm: 90 }),
    ],
    [
      "it lacks something the app gives",
      (init: Record<string, unknown>) => delete init.mediaSession,
    ],
  ])("starts again when %s", (_why, change) => {
    const { container, early, made, page, controller } = start(change);
    expect(container.moveBefore).not.toHaveBeenCalled();
    expect(container.appendChild).toHaveBeenCalledWith(made);
    expect(page.__headStart).toBeUndefined();
    expect(early.remove).toHaveBeenCalled();
    expect(controller.status).toBe("booting");
  });
});
