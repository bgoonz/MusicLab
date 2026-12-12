import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/haptics", () => ({
  Haptics: {},
  ImpactStyle: { Light: "LIGHT", Medium: "MEDIUM", Heavy: "HEAVY" },
  NotificationType: { Success: "SUCCESS", Warning: "WARNING", Error: "ERROR" },
}));
const { feelFailedActions, nativeHaptics, FAILED_WINDOW_MS } =
  await import("./haptics");
type Plugin = Parameters<typeof nativeHaptics>[0];

/** A stand-in for the plugin that records each call, in order. */
function recordingPlugin() {
  const calls: string[] = [];
  const record =
    (method: string) => (options?: { style?: string; type?: string }) => {
      calls.push(
        options ? `${method} ${options.style ?? options.type}` : method,
      );
      return Promise.resolve();
    };
  const plugin = {
    impact: record("impact"),
    notification: record("notification"),
    selectionStart: record("selectionStart"),
    selectionChanged: record("selectionChanged"),
    selectionEnd: record("selectionEnd"),
  } as unknown as Plugin;
  return { plugin, calls };
}

describe("the app's taps, natively", () => {
  it("gives each kind the feedback iOS's own controls give", async () => {
    const { plugin, calls } = recordingPlugin();
    const feel = nativeHaptics(plugin);
    feel("tab");
    expect(calls.splice(0)).toEqual(["impact LIGHT"]);
    feel("switch");
    await vi.waitFor(() => expect(calls.length).toBe(3));
    expect(calls.splice(0)).toEqual([
      "selectionStart",
      "selectionChanged",
      "selectionEnd",
    ]);
    feel("done");
    expect(calls.splice(0)).toEqual(["notification SUCCESS"]);
    feel("warning");
    expect(calls.splice(0)).toEqual(["notification WARNING"]);
    feel("failed");
    expect(calls.splice(0)).toEqual(["notification ERROR"]);
  });

  it("swallows a plugin that fails", async () => {
    const failing = {
      notification: () => Promise.reject(new Error("unavailable")),
    } as unknown as Plugin;
    expect(() => nativeHaptics(failing)("failed")).not.toThrow();
    await Promise.resolve();
  });
});

/** Just enough of a document: alerts with text, listeners, and a MutationObserver stand-in. */
function fakePage() {
  const alerts: { textContent: string }[] = [];
  const listeners = new Map<string, () => void>();
  let changed: (() => void) | null = null;
  vi.stubGlobal(
    "MutationObserver",
    class {
      constructor(callback: () => void) {
        changed = callback;
      }
      observe() {}
      disconnect() {
        changed = null;
      }
    },
  );
  const doc = {
    body: {},
    querySelectorAll: () => alerts,
    addEventListener: (type: string, listener: () => void) =>
      listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  } as unknown as Document;
  return {
    doc,
    tap: () => listeners.get("pointerdown")?.(),
    show: (text: string) => {
      const alert = { textContent: text };
      alerts.push(alert);
      changed?.();
      return alert;
    },
    change: () => changed?.(),
    listening: () => listeners.size,
  };
}

describe("a failed action", () => {
  let clock = 0;
  const now = () => clock;
  beforeEach(() => {
    clock = 1000;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("is an error shown just after the person's tap, felt once", () => {
    const page = fakePage();
    const felt: string[] = [];
    feelFailedActions((kind) => felt.push(kind), page.doc, now);
    page.tap();
    clock += 400;
    page.show("Couldn't save. Try again.");
    page.show("A second line about it.");
    expect(felt).toEqual(["failed"]);
    // The next try that fails again, with a new alert, is felt again.
    page.tap();
    clock += 200;
    page.show("Still couldn't save.");
    expect(felt).toEqual(["failed", "failed"]);
  });

  it("is not an error that comes by itself, or long after a tap", () => {
    const page = fakePage();
    const felt: string[] = [];
    feelFailedActions((kind) => felt.push(kind), page.doc, now);
    page.show("This page couldn't load.");
    page.tap();
    clock += FAILED_WINDOW_MS + 1;
    page.show("Lost the connection.");
    expect(felt).toEqual([]);
  });

  it("is not an alert already showing when the person tapped", () => {
    const page = fakePage();
    const felt: string[] = [];
    feelFailedActions((kind) => felt.push(kind), page.doc, now);
    page.show("Offline: changes will sync later.");
    page.tap();
    clock += 100;
    page.change();
    expect(felt).toEqual([]);
  });

  it("stops listening when asked", () => {
    const page = fakePage();
    const stop = feelFailedActions(() => {}, page.doc, now);
    expect(page.listening()).toBe(4);
    stop();
    expect(page.listening()).toBe(0);
  });
});
