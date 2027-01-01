import { describe, expect, it } from "vitest";
import {
  explainActionError,
  explainError,
  failed,
  loaded,
  loading,
  plainMessage,
} from "./load-state";
import { ConnectionLost } from "../services/ai/builds/run-recovery";

describe("why a load or an action failed (pass 3, B1)", () => {
  it("says offline first, whatever the error", () => {
    expect(explainError(new Error("anything"), false)).toMatch(/offline/);
  });

  it("calls every browser and Firebase network failure unreachable, never their own text", () => {
    for (const error of [
      new TypeError("Failed to fetch"),
      new TypeError("Load failed"),
      new ConnectionLost(),
      { code: "unavailable" },
      { code: "firestore/deadline-exceeded" },
      { code: "auth/network-request-failed" },
      Object.assign(new Error("timed out"), { name: "TimeoutError" }),
    ])
      expect(explainError(error, true)).toMatch(/couldn't be reached/);
  });

  it("keeps the app's own words, and explains everyone else's", () => {
    expect(plainMessage(new Error("That file isn't a backup."))).toBe(
      "That file isn't a backup.",
    );
    for (const error of [
      new TypeError("Failed to fetch"),
      new TypeError("x is undefined"),
      // An error page where JSON was due.
      new SyntaxError("Unexpected token '<'"),
      Object.assign(new Error("Missing or insufficient permissions."), {
        code: "permission-denied",
      }),
    ])
      expect(plainMessage(error)).toBe(explainError(error));
  });

  it("doesn't blame the connection for a bug's TypeError", () => {
    expect(explainError(new TypeError("x is not a function"), true)).toMatch(
      /on our side/,
    );
  });

  it("names a refused read as access, and a full quota as busy", () => {
    expect(explainError({ code: "permission-denied" }, true)).toMatch(
      /don't have access/,
    );
    expect(explainError({ code: "resource-exhausted" }, true)).toMatch(/busy/);
  });

  it("blames this device's storage for an IndexedDB failure", () => {
    expect(explainError(new DOMException("x", "UnknownError"), true)).toMatch(
      /storage/,
    );
  });

  it("says a full device is full, online or not, instead of asking to try again or connect", () => {
    const full = new DOMException("x", "QuotaExceededError");
    for (const online of [true, false])
      expect(explainError(full, online)).toMatch(/out of space.*Free some/);
    expect(plainMessage(full)).toMatch(/out of space/);
  });

  it("falls back to our side, and never shows the raw message", () => {
    const said = explainError(new Error("Firebase: internal (x/y)."), true);
    expect(said).toMatch(/our side/);
    expect(said).not.toContain("Firebase");
    expect(explainError(null, true)).toMatch(/our side/);
  });

  it("puts what failed before why", () => {
    expect(
      explainActionError("Couldn't restore it.", { code: "unavailable" }),
    ).toMatch(/^Couldn't restore it\. Practice Lab couldn't be reached/);
  });
});

describe("load states", () => {
  it("a rejection with nothing in it is still a failure with an error", () => {
    const state = failed(null);
    expect(state.status).toBe("failed");
    expect(state.error).toBeInstanceOf(Error);
  });

  it("only a waiting read is slow", () => {
    expect(loading(true)).toMatchObject({ status: "loading", slow: true });
    expect(loaded(0)).toMatchObject({
      status: "loaded",
      slow: false,
      value: 0,
    });
  });
});
