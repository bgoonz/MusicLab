import { afterEach, describe, expect, it, vi } from "vitest";
import {
  countFailure,
  countingMicFailures,
  failuresOfOneRun,
  setFailureSink,
} from "./failures";

afterEach(() => setFailureSink(null));

describe("failure counts", () => {
  it("go nowhere until the app sets where, and never throw", () => {
    expect(() => countFailure("tool_error")).not.toThrow();
    setFailureSink(() => {
      throw new Error("no counting today");
    });
    expect(() => countFailure("tool_error")).not.toThrow();
  });

  it("counts each kind once per run of a tool, and nothing where tools are being made", () => {
    const sink = vi.fn();
    setFailureSink(sink);
    const run = failuresOfOneRun(true);
    for (let i = 0; i < 5; i++) run("tool_error");
    run("sound_not_started");
    failuresOfOneRun(true)("tool_error");
    failuresOfOneRun(false)("tool_error");
    expect(sink.mock.calls).toEqual([
      ["tool_error"],
      ["sound_not_started"],
      ["tool_error"],
    ]);
  });

  it("counts a microphone that can't be opened, and passes the error on", async () => {
    const sink = vi.fn();
    setFailureSink(sink);
    const error = new Error("NotAllowedError");
    await expect(
      countingMicFailures(async () => Promise.reject(error)),
    ).rejects.toBe(error);
    expect(sink).toHaveBeenCalledExactlyOnceWith("mic_failed");
  });

  it("counts nothing when it opens", async () => {
    const sink = vi.fn();
    setFailureSink(sink);
    await expect(countingMicFailures(async () => "open")).resolves.toBe("open");
    expect(sink).not.toHaveBeenCalled();
  });
});
