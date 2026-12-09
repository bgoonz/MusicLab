import { describe, expect, it } from "vitest";
import {
  cleanScores,
  creditedSeconds,
  open,
  openCode,
  sign,
  signCode,
  type CompletionCode,
  type StartToken,
} from "./codes";

describe("completion codes", () => {
  const start: StartToken = {
    v: 1,
    kind: "start",
    uid: "u1",
    shareId: "s1",
    at: 1_000_000,
  };
  it("signs and opens a token", async () => {
    const token = await sign("secret", start);
    expect(await open<StartToken>("secret", token, "start")).toEqual(start);
  });
  it("rejects tampering, another secret and the wrong kind", async () => {
    const token = await sign("secret", start);
    const [body, mac] = token.split(".");
    const forged = btoa(JSON.stringify({ ...start, at: 0 }))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    expect(await open("secret", `${forged}.${mac}`, "start")).toBeNull();
    expect(await open("other", token, "start")).toBeNull();
    expect(await open<CompletionCode>("secret", token, "done")).toBeNull();
    expect(await open("secret", `${body}`, "start")).toBeNull();
    expect(await open("secret", "nonsense.x.y", "start")).toBeNull();
  });
  it("never credits more than the time that passed", () => {
    expect(creditedSeconds(1800, 0, 300_000)).toBe(300);
    expect(creditedSeconds(120, 0, 300_000)).toBe(120);
    expect(creditedSeconds(-5, 0, 300_000)).toBe(0);
  });

  it("opens version 1 codes as before", async () => {
    const old: CompletionCode = {
      v: 1,
      kind: "done",
      uid: "u1",
      shareId: "s1",
      title: "Scales",
      seconds: 600,
      at: 2_000_000,
    };
    const code = await sign("secret", old);
    expect(await openCode("secret", code)).toEqual(old);
    expect(await open<CompletionCode>("secret", code, "done")).toEqual(old);
    expect(await openCode("other", code)).toBeNull();
    // A start token isn't a code.
    expect(await openCode("secret", await sign("secret", start))).toBeNull();
  });
  it("signs scores in a compact code that can't be edited", async () => {
    const results = [
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Gap Click Ramp", reps: 6 },
    ];
    const code = await signCode("secret", {
      uid: "u1",
      shareId: "s1",
      title: "Scales",
      seconds: 600,
      at: 2_000_000,
      results,
    });
    expect(await openCode("secret", code)).toEqual({
      v: 1,
      kind: "done",
      uid: "u1",
      shareId: "s1",
      title: "Scales",
      seconds: 600,
      at: 2_000_000,
      results,
    });
    const [body, mac] = code.split(".");
    const payload = JSON.parse(Buffer.from(body!, "base64url").toString()) as {
      r: unknown[];
    };
    expect(payload.r).toEqual([
      ["Interval Reader", 18, 20, null],
      ["Gap Click Ramp", null, null, 6],
    ]);
    payload.r = [["Interval Reader", 20, 20, null]];
    expect(
      await openCode(
        "secret",
        `${Buffer.from(JSON.stringify(payload)).toString("base64url")}.${mac}`,
      ),
    ).toBeNull();
    // Without scores a code carries none.
    expect(
      await openCode(
        "secret",
        await signCode("secret", {
          uid: "u1",
          shareId: "s1",
          title: "Scales",
          seconds: 60,
          at: 1,
        }),
      ),
    ).not.toHaveProperty("results");
  });
  it("keeps a code with the most scores short enough to paste", async () => {
    const results = cleanScores(
      Array.from({ length: 20 }, (_, i) => ({
        title: `${"x".repeat(70)}${i}`,
        correct: 99_999,
        attempts: 10_000,
        reps: 10_000,
      })),
    );
    expect(results).toHaveLength(12);
    const code = await signCode("secret", {
      uid: "x".repeat(28),
      shareId: "y".repeat(20),
      title: "z".repeat(80),
      seconds: 43_200,
      at: Date.UTC(2026, 11, 8),
      results,
    });
    expect(code.length).toBeLessThan(1800);
    expect((await openCode("secret", code))?.results).toHaveLength(12);
  });
  it("cleans the scores an app sends", () => {
    expect(
      cleanScores([
        {
          title: "  Interval Reader  ",
          correct: 18.7,
          attempts: 20,
          reps: "6",
        },
        { title: "No numbers" },
        { title: "", reps: 3 },
        { title: "Clamped", correct: -4, attempts: 1e9, reps: Number.NaN },
        "nonsense",
        null,
        { title: "T".repeat(80), reps: 2 },
      ]),
    ).toEqual([
      { title: "Interval Reader", correct: 18, attempts: 20 },
      { title: "Clamped", correct: 0, attempts: 10_000 },
      { title: "T".repeat(60), reps: 2 },
    ]);
    expect(cleanScores("x")).toEqual([]);
    expect(cleanScores(undefined)).toEqual([]);
  });
});
