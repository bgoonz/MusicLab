import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP, setup } from "../test-app";

const part = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
/** Well formed, with a signature nobody made. */
const TOKEN = `${part({ alg: "RS256", kid: "k1" })}.${part({ sub: "u1" })}.c2ln`;

describe("signing in while Google's keys can't be fetched", () => {
  // Fresh each time: jose keeps the keys it fetched.
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  const status = async (keys: () => Promise<Response>, token = TOKEN) => {
    vi.stubGlobal("fetch", vi.fn(keys));
    const { firebaseVerifier } = await import("./auth");
    const { app } = setup({ verify: firebaseVerifier("p") });
    return app.request("/free/status", {
      headers: { Origin: APP, Authorization: `Bearer ${token}` },
    });
  };

  it.each([
    ["no answer", () => Promise.reject(new TypeError("fetch failed"))],
    [
      "a timeout",
      () => Promise.reject(new DOMException("Too slow", "TimeoutError")),
    ],
    ["an error", async () => new Response("", { status: 500 })],
    ["something else than keys", async () => Response.json({ sorry: true })],
  ])(
    "says to try again after %s, in an answer the app can read",
    async (_, keys) => {
      const response = await status(keys);
      expect(response.status).toBe(503);
      expect(response.headers.get("access-control-allow-origin")).toBe(APP);
      expect(await response.json()).toMatchObject({
        code: "try_again",
        error: expect.stringContaining("Try again in a moment"),
      });
    },
  );

  it("still says signed out for a token that is wrong", async () => {
    const keys = async () => Response.json({ keys: [] });
    expect((await status(keys)).status).toBe(401);
    expect((await status(keys, "nonsense")).status).toBe(401);
  });

  it("does the same for App Check", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 500 })),
    );
    const { appCheckVerifier } = await import("./auth");
    await expect(appCheckVerifier("1")(TOKEN)).rejects.toMatchObject({
      status: 503,
    });
    expect(await appCheckVerifier("1")("nonsense")).toBe(false);
  });
});
