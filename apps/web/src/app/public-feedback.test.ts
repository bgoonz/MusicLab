import { describe, expect, it } from "vitest";
import { deliverFeedback, messageHasSecret } from "./public-feedback";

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

describe("deliverFeedback", () => {
  const input = {
    formId: "form",
    api: "https://worker.example",
    fileIssue: true,
    message: "The tuner flickers",
    email: "me@example.com",
    page: "/practice/online-tuner-long-tones",
    subject: "Practice Lab feedback",
    extra: {},
  };

  function fakeFetch(handlers: Record<string, Response>) {
    const calls: { url: string; body: unknown }[] = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      const response = handlers[url];
      if (!response) throw new Error(`unexpected ${url}`);
      return response;
    }) as typeof fetch;
    return { calls, fetchImpl };
  }

  it("files the GitHub issue even when the email service refuses", async () => {
    const { calls, fetchImpl } = fakeFetch({
      "https://formspree.io/f/form": new Response(
        JSON.stringify({ errors: [{ message: "over quota" }] }),
        { status: 422 },
      ),
      "https://worker.example/feedback": new Response(
        JSON.stringify({ ok: true, issue: 18 }),
        { status: 200 },
      ),
    });
    const result = await deliverFeedback(input, fetchImpl);
    expect(result.email).toEqual({ ok: false, error: "over quota" });
    expect(result.issue).toEqual({ ok: true, number: 18 });
    const issue = calls.find((call) => call.url.endsWith("/feedback"));
    expect(issue?.body).toEqual({
      message: "The tuner flickers",
      page: "/practice/online-tuner-long-tones",
    });
    expect(JSON.stringify(issue?.body)).not.toContain("me@example.com");
  });

  it("sends the email even when the issue endpoint fails", async () => {
    const { fetchImpl } = fakeFetch({
      "https://formspree.io/f/form": new Response(
        JSON.stringify({ ok: true }),
        { status: 200 },
      ),
      "https://worker.example/feedback": new Response(
        JSON.stringify({ error: "Couldn't file the issue." }),
        { status: 502 },
      ),
    });
    const result = await deliverFeedback(input, fetchImpl);
    expect(result.email.ok).toBe(true);
    expect(result.issue).toEqual({
      ok: false,
      error: "Couldn't file the issue.",
    });
  });

  it("does not post a key, and still sends the email", async () => {
    const { calls, fetchImpl } = fakeFetch({
      "https://formspree.io/f/form": new Response(
        JSON.stringify({ ok: true }),
        { status: 200 },
      ),
    });
    const result = await deliverFeedback(
      { ...input, message: "key sk-or-v1-abc1234567890" },
      fetchImpl,
    );
    expect(result.email.ok).toBe(true);
    expect(result.issue).toBeNull();
    expect(calls).toHaveLength(1);
  });

  const pictures = ["data:image/jpeg;base64,/9j/AAAA"];
  const ok = () => new Response(JSON.stringify({ ok: true }), { status: 200 });

  it("sends pictures only to the Worker, and says when they went", async () => {
    const { calls, fetchImpl } = fakeFetch({
      "https://formspree.io/f/form": ok(),
      "https://worker.example/feedback": Response.json({
        ok: true,
        issue: 18,
        pictures: 1,
      }),
    });
    const result = await deliverFeedback({ ...input, pictures }, fetchImpl);
    expect(result.pictures).toEqual({ ok: true });
    expect(result.issue).toEqual({ ok: true, number: 18 });
    const [email, worker] = calls;
    expect(JSON.stringify(email!.body)).not.toContain("base64");
    expect(worker!.body).toMatchObject({ pictures });
    expect(worker!.body).not.toHaveProperty("private");
  });

  it("keeps the message when the pictures fail, also with an older Worker", async () => {
    for (const answer of [
      Response.json({ ok: true, issue: 18, pictures: 0 }),
      Response.json({ ok: true, issue: 18 }),
      new Response("Payload Too Large", { status: 413 }),
    ]) {
      const { fetchImpl } = fakeFetch({
        "https://formspree.io/f/form": ok(),
        "https://worker.example/feedback": answer,
      });
      const result = await deliverFeedback({ ...input, pictures }, fetchImpl);
      expect(result.email.ok).toBe(true);
      expect(result.pictures).toEqual({ ok: false });
    }
  });

  it("asks for no issue when the message with the pictures looks like a key", async () => {
    const { calls, fetchImpl } = fakeFetch({
      "https://formspree.io/f/form": ok(),
      "https://worker.example/feedback": Response.json({
        ok: true,
        issue: null,
        pictures: 1,
      }),
    });
    const result = await deliverFeedback(
      { ...input, message: "sk_live_abcdefghij", pictures },
      fetchImpl,
    );
    expect(calls[1]!.body).toMatchObject({ private: true });
    expect(result.issue).toBeNull();
    expect(result.pictures).toEqual({ ok: true });
  });
});
