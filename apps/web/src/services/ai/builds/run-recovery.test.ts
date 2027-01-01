import type { RunStatus } from "@practice-lab/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ConnectionLost,
  friendlyError,
  isNetworkError,
  waitForRun,
  withRecovery,
} from "./run-recovery";

// The tests run in Node: a document that can go hidden and come back.
const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
beforeEach(() => {
  (globalThis as { document?: unknown }).document = page;
});
afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
});
const comeBack = () => {
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
};

const tool = {
  type: "tool",
  tool: { manifest: { title: "Drone" } },
  summary: "Done.",
};
const result = (event: unknown) =>
  (event as { type?: string }).type === "tool"
    ? (event as typeof tool)
    : undefined;
const statuses = (...list: (RunStatus | Error)[]) => {
  let i = 0;
  return {
    calls: () => i,
    status: async () => {
      const next = list[Math.min(i++, list.length - 1)]!;
      if (next instanceof Error) throw next;
      return next;
    },
  };
};

describe("never the browser's network text", () => {
  it("recognises Safari, Chrome and Firefox network failures and says it plainly", () => {
    for (const text of [
      "Load failed",
      "Failed to fetch",
      "NetworkError when attempting to fetch resource.",
      "Firebase: Error (auth/network-request-failed).",
    ]) {
      expect(isNetworkError(new TypeError(text))).toBe(true);
      expect(friendlyError(text)).not.toMatch(
        /load failed|failed to fetch|networkerror|firebase/i,
      );
      expect(friendlyError(`Couldn't reach the model service: ${text}`)).toBe(
        new ConnectionLost().message,
      );
    }
    expect(isNetworkError(new Error("The model ran out of output space"))).toBe(
      false,
    );
    expect(friendlyError("You've used your free builds.")).toBe(
      "You've used your free builds.",
    );
  });
});

describe("collecting a run after its stream broke", () => {
  it("waits while it runs and returns the result when it's done", async () => {
    const lookup = statuses(
      { status: "running" },
      { status: "running" },
      { status: "done", event: tool, paid: true, charged: true },
    );
    const got = await waitForRun({
      runId: "r",
      lookup,
      result,
      signal: new AbortController().signal,
      pollMs: 1,
    });
    expect(got.summary).toBe("Done.");
    expect(lookup.calls()).toBe(3);
  });

  it("keeps trying while still offline", async () => {
    const lookup = statuses(new TypeError("Load failed"), {
      status: "done",
      event: tool,
    });
    expect(
      (
        await waitForRun({
          runId: "r",
          lookup,
          result,
          signal: new AbortController().signal,
          pollMs: 1,
        })
      ).summary,
    ).toBe("Done.");
  });

  it("says plainly that it failed, and what it cost", async () => {
    const paid = statuses({
      status: "failed",
      error: "The model's tool still had problems.",
      paid: true,
      charged: false,
    });
    await expect(
      waitForRun({
        runId: "r",
        lookup: paid,
        result,
        signal: new AbortController().signal,
        pollMs: 1,
      }),
    ).rejects.toThrow(
      "The model's tool still had problems. No credits were used.",
    );
    const free = statuses({
      status: "failed",
      error: "Generation failed.",
      paid: false,
    });
    await expect(
      waitForRun({
        runId: "r",
        lookup: free,
        result,
        signal: new AbortController().signal,
        pollMs: 1,
      }),
    ).rejects.toThrow(/didn't use up one of your free requests/);
  });

  it("says nothing was used when the request never reached the Worker", async () => {
    const lookup = statuses({ status: "unknown" });
    await expect(
      waitForRun({
        runId: "r",
        lookup,
        result,
        signal: new AbortController().signal,
        pollMs: 1,
      }),
    ).rejects.toThrow(/didn't reach Practice Lab, so nothing was used/);
    expect(lookup.calls()).toBe(3);
  });

  it("checks at once when the page is visible again", async () => {
    const lookup = statuses(
      { status: "running" },
      { status: "done", event: tool },
    );
    const waiting = waitForRun({
      runId: "r",
      lookup,
      result,
      signal: new AbortController().signal,
      pollMs: 60_000,
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    comeBack();
    expect((await waiting).summary).toBe("Done.");
  });
});

describe("a streamed request with recovery", () => {
  it("collects the result when the stream breaks, and tells the page it's reconnecting", async () => {
    const lookup = statuses(
      { status: "running" },
      { status: "done", event: tool },
    );
    let reconnecting = false;
    const got = await withRecovery(() => Promise.reject(new ConnectionLost()), {
      runId: "r",
      lookup,
      result,
      signal: new AbortController().signal,
      onReconnecting: () => (reconnecting = true),
      pollMs: 1,
    });
    expect(got.summary).toBe("Done.");
    expect(reconnecting).toBe(true);
  });

  it("uses a finished result found when the page comes back, even if the stream hangs", async () => {
    const lookup = statuses({ status: "done", event: tool });
    let streamSignal: AbortSignal | undefined;
    const pending = withRecovery(
      (signal) => {
        streamSignal = signal;
        return new Promise<typeof tool>(() => {});
      },
      { runId: "r", lookup, result, signal: new AbortController().signal },
    );
    comeBack();
    expect((await pending).summary).toBe("Done.");
    // The hanging stream is let go.
    expect(streamSignal?.aborted).toBe(true);
  });

  const hanging = (lookup: ReturnType<typeof statuses>) =>
    withRecovery(() => new Promise<typeof tool>(() => {}), {
      runId: "r",
      lookup,
      result,
      signal: new AbortController().signal,
      pollMs: 1,
    });

  it("keeps asking after coming back before the run ended, while the stream hangs (10-12)", async () => {
    const lookup = statuses(
      { status: "running" },
      new TypeError("Load failed"),
      { status: "running" },
      { status: "done", event: tool },
    );
    const pending = hanging(lookup);
    comeBack();
    expect((await pending).summary).toBe("Done.");
    expect(lookup.calls()).toBe(4);
  });

  it("says a run failed while the stream hung (10-12)", async () => {
    const pending = hanging(
      statuses(
        { status: "running" },
        { status: "failed", error: "Generation failed.", paid: true },
      ),
    );
    comeBack();
    await expect(pending).rejects.toThrow(
      "Generation failed. No credits were used.",
    );
  });

  it("asks once and leaves a stream that is still talking alone (10-12)", async () => {
    const lookup = statuses({ status: "running" }, { status: "unknown" });
    let finish = (_: typeof tool) => {};
    const pending = withRecovery(
      (_signal, alive) => {
        alive();
        return new Promise<typeof tool>((resolve) => (finish = resolve));
      },
      {
        runId: "r",
        lookup,
        result,
        signal: new AbortController().signal,
        pollMs: 1,
      },
    );
    comeBack();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(lookup.calls()).toBe(1);
    finish(tool);
    expect((await pending).summary).toBe("Done.");
  });

  it("passes other errors through, and needs a run id to recover", async () => {
    const lookup = statuses({ status: "done", event: tool });
    await expect(
      withRecovery(
        () => Promise.reject(new Error("You've used your free builds.")),
        { runId: "r", lookup, result, signal: new AbortController().signal },
      ),
    ).rejects.toThrow("free builds");
    await expect(
      withRecovery(() => Promise.reject(new ConnectionLost()), {
        result,
        signal: new AbortController().signal,
      }),
    ).rejects.toBeInstanceOf(ConnectionLost);
  });
});
