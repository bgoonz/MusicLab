import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createFeedbackApp, FEEDBACK_LIMITS, issueBody, issueTitle } from "./feedback";
import type { D1Database, D1PreparedStatement } from "./store";

function d1(): D1Database {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(new URL("../migrations/", import.meta.url)).sort()) db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
  const statement = (sql: string, values: unknown[] = []): D1PreparedStatement => ({
    bind: (...next) => statement(sql, next),
    first: async <T,>() => (db.prepare(sql).get(...(values as never[])) as T | undefined) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(values as never[])).changes) } }),
  });
  return { prepare: (sql) => statement(sql), batch: async () => [] } as D1Database;
}

function setup(token = "t0ken") {
  const calls: { url: string; init: RequestInit }[] = [];
  const app = createFeedbackApp({
    appOrigins: ["https://practicelabmusic.com"],
    repo: "owner/repo",
    token,
    db: d1(),
    now: () => new Date("2026-12-01T10:00:00Z"),
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Response.json({ number: 40 + calls.length }, { status: 201 });
    }) as typeof fetch,
  });
  const post = (body: unknown, ip = "1.2.3.4") =>
    app.request("/feedback", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, Origin: "https://practicelabmusic.com" }, body: JSON.stringify(body) });
  return { calls, post };
}

describe("feedback issues", () => {
  it("files a message as a labelled issue, without anything about the sender", async () => {
    const { calls, post } = setup();
    const response = await post({ message: "The tuner flickers\nwhen I play low notes. cc @someone", page: "/practice/online-tuner-long-tones", email: "me@example.com" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, issue: 41 });
    expect(calls[0]!.url).toBe("https://api.github.com/repos/owner/repo/issues");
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
    for (let i = 0; i < FEEDBACK_LIMITS.perSenderPerHour; i++) expect((await post({ message: `idea ${i}` })).status).toBe(200);
    expect((await post({ message: "one more" })).status).toBe(429);
    expect((await post({ message: "someone else" }, "5.6.7.8")).status).toBe(200);
    expect(calls).toHaveLength(FEEDBACK_LIMITS.perSenderPerHour + 1);
  });

  it("shortens long titles", () => {
    expect(issueTitle("x".repeat(200))).toHaveLength("Feedback: ".length + 70);
    expect(issueBody("a", "", new Date("2026-12-01"))).toContain("Sent from the feedback form on 2026-12-01");
  });
});
