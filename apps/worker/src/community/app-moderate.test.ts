import { ModerationUses } from "./moderation-uses";
import { describe, expect, it } from "vitest";
import { OpenRouterError } from "@practice-lab/generator";
import { d1 } from "../test-d1";
import { setup } from "../test-app";

describe("publish-time check (decision 7)", () => {
  it("asks the low-cost model, charges the budget, and reads its verdict", async () => {
    const t = setup({
      reply: '{"verdict":"block","reason":"Spam link."}',
      cost: 0.0004,
    });
    const response = await t.request("/free/moderate", {
      user: "ann",
      body: { title: "Scales", description: "", text: "buy now" },
    });
    expect(await response.json()).toMatchObject({
      verdict: "block",
      reason: "Spam link.",
    });
    expect(t.calls.at(-1)?.effort).toBe("low");
    expect((await t.store.budget("2026-12")).spentMicro).toBe(400);
    expect(await t.status("ann")).toMatchObject({ used: 0 });
  });
  it("doesn't keep publishing waiting for a model that asks for time", async () => {
    let asked = 0;
    const t = setup({
      chat: {
        complete: async () => {
          asked++;
          throw new OpenRouterError("Slow down", 429, true, undefined, 25_000);
        },
      },
    });
    const response = await t.request("/free/moderate", {
      user: "ann",
      body: { title: "Scales" },
    });
    expect(await response.json()).toMatchObject({ verdict: "unchecked" });
    expect(asked).toBe(1);
  });
  it("says unchecked when the budget is spent", async () => {
    const t = setup({ config: { monthlyCapUsd: 0 } });
    const response = await t.request("/free/moderate", {
      user: "ann",
      body: { title: "Scales" },
    });
    expect(await response.json()).toMatchObject({ verdict: "unchecked" });
    expect(t.calls.length).toBe(0);
  });
  it("lets one account check only so many tools a day, however fast it asks (E1)", async () => {
    const t = setup({
      reply: '{"verdict":"ok","reason":""}',
      cost: 0.0004,
      config: { moderationsPerDay: 3 },
    });
    const check = (user: string) =>
      t.request("/free/moderate", { user, body: { title: "Scales" } });
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => check("ann")),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([
      200, 200, 200, 429, 429,
    ]);
    expect(t.calls.length).toBe(3);
    expect(await (await check("ann")).json()).toMatchObject({
      code: "moderation_limit",
    });
    expect((await check("bob")).status).toBe(200);
  });
  it("counts the last 24 hours, and forgets older checks", async () => {
    const db = d1();
    const uses = new ModerationUses(db);
    const day = 24 * 60 * 60 * 1000;
    const take = (id: string, now: number) =>
      uses.take({ id, uid: "ann", now, perDay: 1 });
    expect(await take("a", day)).toBe(true);
    expect(await take("b", 2 * day - 1)).toBe(false);
    expect(await take("c", 2 * day)).toBe(true);
    const rows = await db.prepare("SELECT id FROM moderation_uses").all();
    expect(rows.results).toEqual([{ id: "c" }]);
  });
});
