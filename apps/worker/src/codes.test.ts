import { describe, expect, it } from "vitest";
import { creditedSeconds, open, sign, type CompletionCode, type StartToken } from "./codes";

describe("completion codes", () => {
  const start: StartToken = { v: 1, kind: "start", uid: "u1", shareId: "s1", at: 1_000_000 };
  it("signs and opens a token", async () => {
    const token = await sign("secret", start);
    expect(await open<StartToken>("secret", token, "start")).toEqual(start);
  });
  it("rejects tampering, another secret and the wrong kind", async () => {
    const token = await sign("secret", start);
    const [body, mac] = token.split(".");
    const forged = btoa(JSON.stringify({ ...start, at: 0 })).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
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
});
