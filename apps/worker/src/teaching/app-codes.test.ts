import { describe, expect, it } from "vitest";
import { SMALL_BODY_BYTES } from "../app";
import { sign, type CompletionCode } from "./codes";
import { setup } from "../test-app";

describe("completion codes (decision 8)", () => {
  it("refuses an oversized body on the code and refund routes (security audit, 9 December)", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const padding = "x".repeat(SMALL_BODY_BYTES);
    for (const path of [
      "/free/practice/start",
      "/free/practice/finish",
      "/free/practice/verify",
      "/free/credits/refund",
    ])
      expect(
        (await t.request(path, { user: "stu", body: { padding } })).status,
      ).toBe(413);
    expect(
      (
        await t.request("/free/practice/start", {
          user: "stu",
          body: { shareId: "share1" },
        })
      ).status,
    ).toBe(200);
  });

  it("certifies no more time than passed, and only for the student who started", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const { token } = (await (
      await t.request("/free/practice/start", {
        user: "stu",
        body: { shareId: "share1" },
      })
    ).json()) as { token: string };
    t.setClock(
      new Date(new Date("2026-12-05T12:00:00Z").getTime() + 10 * 60 * 1000),
    );
    expect(
      (
        await t.request("/free/practice/finish", {
          user: "other",
          body: { token, seconds: 600, title: "Scales" },
        })
      ).status,
    ).toBe(400);
    const done = (await (
      await t.request("/free/practice/finish", {
        user: "stu",
        body: { token, seconds: 3600, title: "Scales" },
      })
    ).json()) as { code: string; seconds: number };
    expect(done.seconds).toBe(600);
    const checked = await (
      await t.request("/free/practice/verify", {
        user: "teacher",
        body: { code: done.code },
      })
    ).json();
    expect(checked).toMatchObject({
      valid: true,
      shareId: "share1",
      uid: "stu",
      seconds: 600,
      title: "Scales",
    });
    expect(
      await (
        await t.request("/free/practice/verify", {
          user: "teacher",
          body: { code: done.code.slice(0, -2) + "xx" },
        })
      ).json(),
    ).toEqual({ valid: false });
  });
  it("signs each drill's reported score into the code, and verify returns them", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const { token } = (await (
      await t.request("/free/practice/start", {
        user: "stu",
        body: { shareId: "share1" },
      })
    ).json()) as { token: string };
    t.setClock(
      new Date(new Date("2026-12-05T12:00:00Z").getTime() + 10 * 60 * 1000),
    );
    const results = [
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6, summary: "ignored" },
      { title: "Nothing reported" },
      ...Array.from({ length: 15 }, (_, i) => ({
        title: `Drill ${i}`,
        reps: 1,
      })),
    ];
    const done = (await (
      await t.request("/free/practice/finish", {
        user: "stu",
        body: { token, seconds: 600, title: "Scales", results },
      })
    ).json()) as { code: string };
    const checked = (await (
      await t.request("/free/practice/verify", {
        user: "teacher",
        body: { code: done.code },
      })
    ).json()) as { results: unknown[] };
    expect(checked).toMatchObject({
      valid: true,
      shareId: "share1",
      uid: "stu",
      seconds: 600,
      title: "Scales",
    });
    // At most 12 drills are read; one without numbers is dropped.
    expect(checked.results).toHaveLength(11);
    expect(checked.results.slice(0, 2)).toEqual([
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6 },
    ]);
  });
  it("still verifies codes signed before scores, exactly as before", async () => {
    const t = setup({ codeSecret: "s3cret" });
    const old: CompletionCode = {
      v: 1,
      kind: "done",
      uid: "stu",
      shareId: "share1",
      title: "Scales",
      seconds: 600,
      at: 1_764_936_000_000,
    };
    const code = await sign("s3cret", old);
    expect(
      await (
        await t.request("/free/practice/verify", {
          user: "teacher",
          body: { code },
        })
      ).json(),
    ).toEqual({
      valid: true,
      shareId: "share1",
      uid: "stu",
      title: "Scales",
      seconds: 600,
      at: 1_764_936_000_000,
    });
  });
  it("says not set up without a secret", async () => {
    const t = setup();
    expect(
      (
        await t.request("/free/practice/start", {
          user: "stu",
          body: { shareId: "s" },
        })
      ).status,
    ).toBe(503);
  });
});
