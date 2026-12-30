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
  const FORM = "https://formspree.io/f/form";
  const ISSUE = "https://worker.example/feedback";
  const PICTURES = "https://worker.example/feedback/pictures";
  const page = input.page;

  it("sends the message first, then the pictures in a request of their own", async () => {
    const { calls, fetchImpl } = fakeFetch({
      [FORM]: Response.json({ ok: true }),
      [ISSUE]: Response.json({ ok: true, issue: 18 }),
      [PICTURES]: Response.json({ ok: true, pictures: 1 }),
    });
    const result = await deliverFeedback({ ...input, pictures }, fetchImpl);
    expect(result).toMatchObject({
      email: { ok: true },
      issue: { ok: true, number: 18 },
      pictures: { ok: true },
    });
    expect(calls.map((call) => call.url)).toEqual([FORM, ISSUE, PICTURES]);
    expect(calls[1]!.body).toEqual({
      message: input.message,
      page,
      pictures: 1,
    });
    expect(calls[2]!.body).toEqual({ message: input.message, page, pictures });
    expect(JSON.stringify(calls[0]!.body)).not.toContain("base64");
  });

  it("still sends the pictures when the message fails, and says when they fail", async () => {
    const failed = await deliverFeedback(
      { ...input, pictures },
      fakeFetch({ [PICTURES]: Response.json({ ok: true, pictures: 1 }) })
        .fetchImpl,
    );
    expect(failed.email.ok).toBe(false);
    expect(failed.pictures).toEqual({ ok: true });
    for (const answer of [
      new Response("Worker exceeded resource limits", { status: 503 }),
      new Response("404 Not Found", { status: 404 }),
      Response.json({ ok: true, pictures: 0 }),
    ]) {
      const result = await deliverFeedback(
        { ...input, pictures },
        fakeFetch({
          [FORM]: Response.json({ ok: true }),
          [ISSUE]: Response.json({ ok: true, issue: 18 }),
          [PICTURES]: answer,
        }).fetchImpl,
      );
      expect(result.issue).toEqual({ ok: true, number: 18 });
      expect(result.pictures).toEqual({ ok: false });
    }
  });

  it("asks for no issue when the message with the pictures looks like a key", async () => {
    const { calls, fetchImpl } = fakeFetch({
      [FORM]: Response.json({ ok: true }),
      [PICTURES]: Response.json({ ok: true, pictures: 1 }),
    });
    const result = await deliverFeedback(
      { ...input, message: "sk_live_abcdefghij", pictures },
      fetchImpl,
    );
    expect(calls.map((call) => call.url)).toEqual([FORM, PICTURES]);
    expect(result.issue).toBeNull();
    expect(result.pictures).toEqual({ ok: true });
  });
});
