import { describe, expect, it } from "vitest";
import { DEFAULT_REQUEST_TIMEOUT_MS, requestTimeout } from "./request-timeouts";

describe("requestTimeout", () => {
  it("lets lab.mic.start / lab.midi.start wait as long as the browser's prompt may be open", () => {
    expect(requestTimeout("input.start")).toBe(120_000);
    expect(requestTimeout("latency.calibrate")).toBe(120_000);
  });

  it("lets the app listen to a whole song", () => {
    expect(requestTimeout("media.analyze")).toBeGreaterThan(120_000);
    expect(requestTimeout("media.transcribe")).toBeGreaterThan(360_000);
  });

  it("keeps the default for quick requests and long waits for the app's questions", () => {
    expect(requestTimeout("input.stop")).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
    expect(requestTimeout("storage.load")).toBe(DEFAULT_REQUEST_TIMEOUT_MS);
    expect(requestTimeout("file.export")).toBe(600_000);
    expect(requestTimeout("takes")).toBe(600_000);
  });

  it("lets the musician take their time in the app's file chooser", () => {
    expect(requestTimeout("file.pick")).toBe(600_000);
  });
});
