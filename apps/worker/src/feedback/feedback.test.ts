import { describe, expect, it } from "vitest";
import {
  createFeedbackApp,
  FEEDBACK_LIMITS,
  forgetOldSends,
  issueBody,
  issueTitle,
  messageHasSecret,
  publicIssuePage,
} from "./feedback";
import { d1 } from "../test-d1";

function setup(token = "t0ken", db = d1(), hashSecret = "s3cret") {
  const calls: { url: string; init: RequestInit }[] = [];
  const app = createFeedbackApp({
    appOrigins: ["https://practicelabmusic.com"],
    repo: "owner/repo",
    token,
    hashSecret,
    db,
    now: () => new Date("2026-12-01T10:00:00Z"),
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Response.json({ number: 40 + calls.length }, { status: 201 });
    }) as typeof fetch,
  });
  const post = (body: unknown, ip = "1.2.3.4") =>
    app.request("/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": ip,
        Origin: "https://practicelabmusic.com",
      },
      body: JSON.stringify(body),
    });
  return { calls, post };
}

describe("feedback issues", () => {
  it("files a message as a labelled issue, without anything about the sender", async () => {
    const { calls, post } = setup();
    const response = await post({
      message: "The tuner flickers\nwhen I play low notes. cc @someone",
      page: "/practice/online-tuner-long-tones",
      email: "me@example.com",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, issue: 41 });
    expect(calls[0]!.url).toBe(
      "https://api.github.com/repos/owner/repo/issues",
    );
    const sent = JSON.parse(String(calls[0]!.init.body));
    expect(sent.title).toBe("Feedback: The tuner flickers");
    expect(sent.labels).toEqual(["feedback"]);
    expect(sent.body).toContain("> when I play low notes. cc @​someone");
    expect(sent.body).toContain("`/practice/online-tuner-long-tones`");
    expect(sent.body).not.toContain("me@example.com");
    expect(sent.body).not.toContain("1.2.3.4");
  });

  it("refuses empty messages, and does nothing without a token", async () => {
    expect((await setup().post({ message: "  " })).status).toBe(400);
    const { calls, post } = setup("");
    expect((await post({ message: "hi" })).status).toBe(503);
    expect(calls).toHaveLength(0);
  });

  it("limits how often one sender can file issues", async () => {
    const { calls, post } = setup();
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++)
      expect((await post({ message: `idea ${i}` })).status).toBe(200);
    const refused = await post({ message: "one more" });
    expect(refused.status).toBe(429);
    // Nothing files it later, and the Worker can't know whether the email was sent.
    expect(await refused.text()).not.toMatch(/later|email/);
    expect((await post({ message: "someone else" }, "5.6.7.8")).status).toBe(
      200,
    );
    expect(calls).toHaveLength(FEEDBACK_LIMITS.perSenderPerHour + 1);
  });

  it("keeps nothing a sender's address can be found from without the Worker's secret", async () => {
    const kept = async (secret: string) => {
      const db = d1();
      await setup("t0ken", db, secret).post({ message: "Hi" });
      const row = await db
        .prepare("SELECT sender FROM feedback_sends")
        .first<{ sender: string }>();
      return row!.sender;
    };
    const plain = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode("practice-lab-feedback:1.2.3.4"),
    );
    const sender = await kept("s3cret");
    expect(sender).toMatch(/^[0-9a-f]{24}$/);
    expect(Buffer.from(plain).toString("hex").slice(0, 24)).not.toBe(sender);
    expect(await kept("s3cret")).toBe(sender);
    expect(await kept("another")).not.toBe(sender);
    // Without a secret it still isn't the plain hash.
    expect(Buffer.from(plain).toString("hex").slice(0, 24)).not.toBe(
      await kept(""),
    );
  });

  it("forgets who sent what after two days, without another message", async () => {
    const db = d1();
    await setup("t0ken", db).post({ message: "Hi" });
    const left = async () =>
      (await db
        .prepare("SELECT COUNT(*) AS n FROM feedback_sends")
        .first<{ n: number }>())!.n;
    await forgetOldSends(db, new Date("2026-12-03T09:00:00Z"));
    expect(await left()).toBe(1);
    await forgetOldSends(db, new Date("2026-12-03T11:00:00Z"));
    expect(await left()).toBe(0);
  });

  it("keeps to the limit when messages arrive at the same moment", async () => {
    const { calls, post } = setup();
    const results = await Promise.all(
      Array.from({ length: FEEDBACK_LIMITS.perSenderPerHour + 3 }, (_, i) =>
        post({ message: `burst ${i}` }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(
      FEEDBACK_LIMITS.perSenderPerHour,
    );
    expect(results.filter((r) => r.status === 429)).toHaveLength(3);
    expect(calls).toHaveLength(FEEDBACK_LIMITS.perSenderPerHour);
  });

  it("doesn't count report alerts toward everyone's daily limit", async () => {
    const db = d1();
    const { post } = setup("t0ken", db);
    // Report alerts share the table, as "report:<uid>" (report-alert.ts).
    await post({ message: "make the table" });
    const sentAt = "2026-12-01T09:00:00.000Z";
    for (let i = 0; i < FEEDBACK_LIMITS.allPerDay; i++)
      await db
        .prepare("INSERT INTO feedback_sends (sender, sent_at) VALUES (?, ?)")
        .bind(`report:u${i}`, sentAt)
        .run();
    expect((await post({ message: "still heard" }, "9.9.9.9")).status).toBe(
      200,
    );
  });

  it("shortens long titles", () => {
    expect(issueTitle("x".repeat(200))).toHaveLength("Feedback: ".length + 70);
    expect(issueBody("a", "", new Date("2026-12-01"))).toContain(
      "Sent from the feedback form on 2026-12-01",
    );
    expect(issueBody("a", null, new Date("2026-12-01"))).toContain(
      "Sent from a private page",
    );
  });

  it("does not publish a key, a token, or a private page path", async () => {
    const { calls, post } = setup();
    const secret = await post({
      message: "my key is sk-or-v1-abc1234567890 please look",
      page: "/practice/tuner",
    });
    expect(secret.status).toBe(400);
    expect(calls).toHaveLength(0);
    const filed = await post({
      message: "The room page froze",
      page: "/live/room-9f3a",
    });
    expect(filed.status).toBe(200);
    const sent = JSON.parse(String(calls[0]!.init.body));
    expect(sent.body).toContain("Sent from a private page");
    expect(sent.body).not.toContain("room-9f3a");
    expect(messageHasSecret("ordinary tuner bug")).toBe(false);
    expect(publicIssuePage("/practice/online-tuner-long-tones")).toBe(
      "/practice/online-tuner-long-tones",
    );
    expect(publicIssuePage("/lessons/new")).toBe("/lessons/new");
    expect(publicIssuePage("/settings")).toBeNull();
    expect(publicIssuePage("/t/abc")).toBeNull();
  });
});
