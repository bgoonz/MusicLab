import { afterEach, expect, it, vi } from "vitest";
import { mount } from "../testing/mini-react";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("../testing/mini-react")).hooks,
}));
const digestLesson = vi.hoisted(() => vi.fn());
vi.mock("../app/ai/ai", () => ({
  useAi: () => ({
    model: "auto",
    effort: "medium",
    assistSource: "free",
    ready: true,
    assistGenerator: () => ({
      kind: "free",
      digestLesson,
      runStatus: async () => ({ status: "unknown" }),
    }),
    runLookup: () => null,
    refreshFree: () => {},
  }),
}));
vi.mock("../app/services", () => ({
  useServices: () => ({ analytics: { count: () => {} }, user: { id: "u1" } }),
}));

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
