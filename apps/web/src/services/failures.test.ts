import { afterEach, describe, expect, it, vi } from "vitest";
import {
  countFailure,
  countingMicFailures,
  failuresOfOneRun,
  micFailure,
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

  it("tells a refused microphone from one that couldn't open, and passes the error on", async () => {
    const reported: unknown[] = [];
    const refused = Object.assign(new Error("no"), { name: "NotAllowedError" });
    const busy = Object.assign(new Error("busy"), { name: "NotReadableError" });
    for (const error of [refused, busy])
      await expect(
        countingMicFailures(
          async () => Promise.reject(error),
          (e) => reported.push(e),
        ),
      ).rejects.toBe(error);
    expect(reported.map(micFailure)).toEqual(["mic_denied", "mic_failed"]);
  });

  it("reports nothing when it opens, and a broken report doesn't hide the error", async () => {
    const report = vi.fn();
    await expect(countingMicFailures(async () => "open", report)).resolves.toBe(
      "open",
    );
    expect(report).not.toHaveBeenCalled();
    const error = new Error("busy");
    await expect(
      countingMicFailures(
        async () => Promise.reject(error),
        () => {
          throw new Error("no counting today");
        },
      ),
    ).rejects.toBe(error);
  });
});
