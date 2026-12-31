import { beforeEach, expect, it, vi } from "vitest";
import {
  forgetRequest,
  openRequest,
  rememberRequest,
  textFingerprint,
} from "./open-request";

const storage = new Map<string, string>();
beforeEach(() => {
  storage.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  });
});

it("finds the newest request about the same thing, per account, until it has ended", () => {
  const at = Date.now();
  rememberRequest("u1", { runId: "a", kind: "plan", about: "w1", at });
  rememberRequest("u1", { runId: "b", kind: "plan", about: "w1", at });
  rememberRequest("u1", { runId: "c", kind: "lesson", about: "w1", at });
  expect(openRequest("u1", "plan", "w1")?.runId).toBe("b");
  expect(openRequest("u1", "plan", "w2")).toBeNull();
  expect(openRequest("u2", "plan", "w1")).toBeNull();
  forgetRequest("u1", "b");
  expect(openRequest("u1", "plan", "w1")?.runId).toBe("a");
  forgetRequest("u1", "a");
  forgetRequest("u1", "c");
  expect(storage.size).toBe(0);
});

it("lets go of one the Worker no longer keeps", () => {
  const at = Date.now() - 25 * 60 * 60_000;
  rememberRequest("u1", { runId: "a", kind: "plan", about: "w1", at });
  expect(openRequest("u1", "plan", "w1")).toBeNull();
});

it("gives the same text the same fingerprint, and another text another", async () => {
  const one = await textFingerprint("We worked on fifths.");
  expect(await textFingerprint("We worked on fifths.")).toBe(one);
  expect(await textFingerprint("We worked on fourths.")).not.toBe(one);
});
