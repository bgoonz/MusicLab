import { describe, expect, it } from "vitest";
import { SECRET_PATTERNS, messageHasSecret } from "./secrets";

describe("one list of secret patterns for the browser and the Worker", () => {
  // One example per pattern: adding a pattern means adding its example here.
  const examples = [
    "sk_live_abcdefghij",
    "rk_test_abcdefghij",
    "sk-or-v1-abc1234567890",
    "sk-ant-api03_abcdefgh",
    "ghp_" + "a".repeat(20),
    "github_pat_" + "a".repeat(16),
    "AKIA" + "A".repeat(16),
    "xoxb-1234567890-abc",
    "-----BEGIN RSA PRIVATE KEY-----",
    "eyJ" + "a".repeat(12) + "." + "b".repeat(12) + "." + "c".repeat(8),
  ];

  it("has ten patterns, each catching its example", () => {
    expect(SECRET_PATTERNS).toHaveLength(10);
    SECRET_PATTERNS.forEach((pattern, i) =>
      expect(pattern.test(`see ${examples[i]} here`), String(pattern)).toBe(
        true,
      ),
    );
  });

  it("lets ordinary feedback through", () => {
    for (const text of [
      "The tuner flickers on low notes",
      "I typed my password wrong",
      "my sk_ key is gone",
      "AKIA is a word",
    ]) {
      expect(messageHasSecret(text), text).toBe(false);
    }
  });

  it("is what the browser and the Worker both check", async () => {
    const web = await import("../../../apps/web/src/app/feedback/public-feedback");
    const worker = await import("../../../apps/worker/src/feedback/feedback");
    expect(web.messageHasSecret).toBe(messageHasSecret);
    expect(worker.messageHasSecret).toBe(messageHasSecret);
  });
});
