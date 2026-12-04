import { describe, expect, it } from "vitest";
import { messageHasSecret } from "./public-feedback";

describe("messageHasSecret", () => {
  it("flags common keys and tokens, and leaves ordinary feedback alone", () => {
    expect(messageHasSecret("The tuner flickers on low notes")).toBe(false);
    expect(messageHasSecret("I typed my password wrong")).toBe(false);
    expect(messageHasSecret("key sk-or-v1-abc1234567890")).toBe(true);
    expect(messageHasSecret("sk_live_abcdefghij")).toBe(true);
    expect(messageHasSecret("ghp_" + "a".repeat(20))).toBe(true);
    expect(messageHasSecret("-----BEGIN PRIVATE KEY-----")).toBe(true);
  });
});
