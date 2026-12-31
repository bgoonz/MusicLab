// The automatic sound check when a tool starts listening, without a browser or a microphone.
import type { Tool } from "@practice-lab/protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  listening: false,
  checks: 0,
  output: (() => {}) as () => void,
}));
vi.mock("../input", () => ({
  InputBroker: class {
    get listening() {
      return { microphone: fake.listening, midi: false };
    }
    async start() {
      fake.listening = true;
    }
    stop() {
      fake.listening = false;
    }
    dispose() {
      fake.listening = false;
    }
  },
}));
vi.mock("./sound-check", async (original) => ({
  ...(await original<typeof import("./sound-check")>()),
  needsSoundCheck: () => true,
  runSoundCheck: async () => {
    fake.checks += 1;
    return { ok: true };
  },
}));
vi.mock("../../services/sound/output-device", async (original) => ({
  ...(await original<typeof import("../../services/sound/output-device")>()),
  refreshOutput: () =>
    new Promise<void>((resolve) => {
      fake.output = resolve;
    }),
}));
import { SandboxController } from "../controller";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A tool that judges timing, just started and asking for the microphone. */
function startTool() {
  let deliver: (event: unknown) => void = () => {};
  const contentWindow = { postMessage: () => {} };
  const iframe = {
    setAttribute: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    remove: () => {},
    dataset: {} as Record<string, string>,
    contentWindow,
  };
  vi.stubGlobal("document", { createElement: () => iframe });
  vi.stubGlobal("window", {
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      if (type === "message") deliver = fn;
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
  const controller = new SandboxController({
    container: { appendChild: () => {} } as unknown as HTMLElement,
    sandboxOrigin: "https://sandbox.example",
    tool: {
      manifest: { id: "t", title: "T", permissions: ["microphone"] },
      html: "lab.mic.onOnset(() => {})",
    } as unknown as Tool,
    onEvent: () => {},
  } as unknown as ConstructorParameters<typeof SandboxController>[0]);
  const request = (id: number, method: string) =>
    deliver({
      source: contentWindow,
      origin: "null",
      data: { type: "request", id, method, params: { source: "microphone" } },
    });
  for (const data of [{ type: "ready", sdkVersion: "1" }, { type: "loaded" }])
    deliver({ source: contentWindow, origin: "null", data });
  request(1, "input.start");
  return { controller, stopListening: () => request(2, "input.stop") };
}

describe("the sound check as a tool starts listening", () => {
  beforeEach(() => {
    fake.listening = false;
    fake.checks = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("runs once the output is known", async () => {
    startTool();
    await settle();
    fake.output();
    await settle();
    expect(fake.checks).toBe(1);
  });

  it("doesn't run for a tool closed while the output was looked up", async () => {
    const { controller } = startTool();
    await settle();
    controller.dispose();
    fake.output();
    await settle();
    expect(fake.checks).toBe(0);
  });

  it("doesn't run once the tool has stopped listening", async () => {
    const { stopListening } = startTool();
    await settle();
    stopListening();
    await settle();
    fake.output();
    await settle();
    expect(fake.checks).toBe(0);
  });
});
