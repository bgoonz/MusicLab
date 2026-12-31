import { afterEach, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const digestLesson = vi.hoisted(() => vi.fn());
const cancelRun = vi.hoisted(() => vi.fn());
vi.mock("../app/ai/ai", () => ({
  useAi: () => ({
    model: "auto",
    effort: "medium",
    assistSource: "free",
    ready: true,
    assistGenerator: () => ({
      kind: "free",
      digestLesson,
      cancelRun,
      runStatus: async () => ({ status: "unknown" }),
    }),
    runLookup: () => null,
    refreshFree: () => {},
  }),
}));
vi.mock("../app/services", () => ({
  useServices: () => ({ analytics: { count: () => {} }, user: { id: "u1" } }),
}));

import { ServerError } from "../services/credits/paid-limit";
import { useLessonCleanup } from "./useCleanup";

afterEach(() => vi.unstubAllGlobals());

it("offline, says so at once instead of waiting for notes that were never asked for", async () => {
  vi.stubGlobal("navigator", { onLine: false });
  const cleanup = mount(() => useLessonCleanup());
  expect(await cleanup.result.run("We worked on scales.")).toBeNull();
  await cleanup.settle();
  expect(digestLesson).not.toHaveBeenCalled();
  expect(cleanup.result.state).toEqual({
    busy: false,
    error: "You're offline. Connect to the internet, then try again.",
  });
});

it("after Cancel, notes asked for again wait until the Worker has stopped the first request", async () => {
  vi.stubGlobal(
    "document",
    Object.assign(new EventTarget(), { visibilityState: "visible" }),
  );
  vi.useFakeTimers();
  try {
    const cleanup = mount(() => useLessonCleanup());
    digestLesson.mockImplementationOnce(
      (_request: unknown, _onEvent: unknown, signal: AbortSignal) =>
        new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    );
    const first = cleanup.result.run("We worked on scales.");
    await vi.waitFor(() => expect(digestLesson).toHaveBeenCalledTimes(1));
    cleanup.result.cancel();
    expect(await first).toBeNull();
    expect(cancelRun).toHaveBeenCalledTimes(1);

    digestLesson.mockRejectedValueOnce(
      new ServerError("Another paid request of yours is running.", "busy"),
    );
    const notes = { digest: { summary: "Scales" } };
    digestLesson.mockResolvedValueOnce(notes);
    const second = cleanup.result.run("We worked on scales, slowly.");
    // Refused once, and asked again two seconds later.
    await vi.waitFor(() => expect(digestLesson).toHaveBeenCalledTimes(2));
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await second).toEqual(notes);
  } finally {
    vi.useRealTimers();
  }
});
