import { describe, expect, it, vi } from "vitest";
import type { AppUser, HandoffResult } from "./auth";
import {
  completeHandoff,
  customTokenUid,
  redeemHandoff,
  switchQuestion,
  withHandoff,
} from "./sign-in-handoff";

const API = "https://worker.example";
const CODE = "b".repeat(43);
const LINK = "https://practicelabmusic.com/?from=app";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

/** A custom token's shape: header.payload.signature, the payload base64url JSON. */
function token(payload: object) {
  const part = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `eyJhbGciOiJSUzI1NiJ9.${part}.sig`;
}

describe("withHandoff (the app)", () => {
  it("adds the Worker's code to the link's fragment", async () => {
    const fetch = vi.fn(async () => json({ code: CODE }));
    const url = await withHandoff(LINK, async () => "id-token", {
      api: API,
      fetch,
    });
    expect(url).toBe(`${LINK}#handoff=${CODE}`);
    expect(fetch).toHaveBeenCalledWith(
      `${API}/handoff/create`,
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer id-token" },
      }),
    );
  });

  it("opens the plain link signed out, switched off, offline or slow", async () => {
    const plain = async (
      idToken: string | null,
      fetch: typeof globalThis.fetch,
      api = API,
    ) => withHandoff(LINK, async () => idToken, { api, fetch, timeoutMs: 20 });
    const never = vi.fn();
    expect(await plain(null, never)).toBe(LINK);
    expect(await plain("t", never, "")).toBe(LINK);
    expect(never).not.toHaveBeenCalled();
    expect(await plain("t", async () => json({ status: "off" }, 503))).toBe(
      LINK,
    );
    expect(await plain("t", async () => json({ code: "../x" }))).toBe(LINK);
    expect(
      await plain("t", async () => {
        throw new TypeError("offline");
      }),
    ).toBe(LINK);
    const slow = (async (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) =>
        init.signal!.addEventListener("abort", () =>
          reject(new Error("aborted")),
        ),
      )) as unknown as typeof globalThis.fetch;
    expect(await plain("t", slow)).toBe(LINK);
  });
});

describe("customTokenUid", () => {
  it("reads the uid from a token, and null from anything else", () => {
    expect(customTokenUid(token({ uid: "u1", iss: "x" }))).toBe("u1");
    expect(customTokenUid(token({ sub: "u1" }))).toBeNull();
    expect(customTokenUid("nonsense")).toBeNull();
  });
});

describe("redeemHandoff (the website)", () => {
  it("posts the code in the body, never the address", async () => {
    const fetch = vi.fn(async () => json({ customToken: "ct" }));
    expect(await redeemHandoff(CODE, { api: API, fetch })).toBe("ct");
    expect(fetch).toHaveBeenCalledWith(`${API}/handoff/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: CODE }),
    });
  });

  it("gives null for a used code, the switch off or no Worker", async () => {
    expect(
      await redeemHandoff(CODE, {
        api: API,
        fetch: async () => json({ status: "invalid" }, 400),
      }),
    ).toBeNull();
    expect(await redeemHandoff(CODE, { api: "", fetch: vi.fn() })).toBeNull();
  });
});

describe("completeHandoff", () => {
  const ada: AppUser = { id: "ada", name: "Ada", isGuest: false };

  function fakeAuth(result: HandoffResult | Error = "signed_in") {
    const calls: string[] = [];
    return {
      calls,
      signInWithHandoff: vi.fn(
        async (
          customToken: string,
          ask: (current: AppUser) => boolean | Promise<boolean>,
        ) => {
          calls.push(customToken);
          if (result instanceof Error) throw result;
          if (result === "stayed") await ask(ada);
          return result;
        },
      ),
    };
  }

  it("redeems, then signs in with the token", async () => {
    const auth = fakeAuth();
    const outcome = await completeHandoff(CODE, auth, () => true, {
      api: API,
      fetch: async () => json({ customToken: "ct" }),
    });
    expect(outcome).toBe("signed_in");
    expect(auth.calls).toEqual(["ct"]);
  });

  it("passes the question through and reports staying", async () => {
    const auth = fakeAuth("stayed");
    const ask = vi.fn(() => false);
    expect(
      await completeHandoff(CODE, auth, ask, {
        api: API,
        fetch: async () => json({ customToken: "ct" }),
      }),
    ).toBe("stayed");
    expect(ask).toHaveBeenCalledWith(ada);
    expect(switchQuestion(ada)).toContain("signed in here as Ada");
  });

  it("does nothing without a token, and survives a refused sign-in", async () => {
    const auth = fakeAuth();
    expect(
      await completeHandoff(CODE, auth, () => true, {
        api: API,
        fetch: async () => json({ status: "invalid" }, 400),
      }),
    ).toBe("unavailable");
    expect(auth.signInWithHandoff).not.toHaveBeenCalled();
    expect(
      await completeHandoff(
        CODE,
        fakeAuth(new Error("auth/invalid-custom-token")),
        () => true,
        {
          api: API,
          fetch: async () => json({ customToken: "ct" }),
        },
      ),
    ).toBe("failed");
    expect(await completeHandoff(CODE, {}, () => true)).toBe("unavailable");
  });
});
