import { describe, expect, it } from "vitest";
import {
  exportPKCS8,
  exportSPKI,
  generateKeyPair,
  importSPKI,
  jwtVerify,
} from "jose";
import type { VerifiedUser } from "./auth";
import {
  CODE_TTL_MS,
  CREATE_LIMIT,
  CUSTOM_TOKEN_TTL_S,
  HandoffStore,
  createHandoffApp,
  hashCode,
  isAppOrigin,
  isSiteOrigin,
  newCode,
  parseServiceAccount,
  signerFrom,
} from "./handoff";
import { d1 } from "../test-d1";

const APP = "capacitor://localhost";
const SITE = "https://practicelabmusic.com";
const ORIGINS = [
  SITE,
  "https://practice-lab-dev-9d0aa3.web.app",
  APP,
  "https://localhost",
];
const EMAIL = "sign-in-links@example-project.iam.gserviceaccount.com";
const AUDIENCE =
  "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";

const keys = await generateKeyPair("RS256", { extractable: true });
const KEY_JSON = JSON.stringify({
  type: "service_account",
  client_email: EMAIL,
  private_key: await exportPKCS8(keys.privateKey),
});
const PUBLIC = await importSPKI(await exportSPKI(keys.publicKey), "RS256");

const USERS: Record<string, VerifiedUser> = {
  apple: { uid: "u-apple", signInProvider: "apple.com" },
  google: { uid: "u-google", signInProvider: "google.com" },
  custom: { uid: "u-apple", signInProvider: "custom" },
};

function setup(options: { enabled?: boolean; key?: string | undefined } = {}) {
  let clock = Date.parse("2026-12-16T12:00:00Z");
  const store = new HandoffStore(d1());
  const app = createHandoffApp({
    enabled: options.enabled ?? true,
    signer: () => signerFrom("key" in options ? options.key : KEY_JSON),
    store,
    verify: async (token) => USERS[token] ?? null,
    origins: ORIGINS,
    now: () => clock,
  });
  const create = (token: string | null, origin = APP) =>
    app.request("/handoff/create", {
      method: "POST",
      headers: {
        Origin: origin,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  const redeem = (code: unknown, origin = SITE) =>
    app.request("/handoff/redeem", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
  return {
    store,
    create,
    redeem,
    tick: (ms: number) => {
      clock += ms;
    },
    now: () => clock,
  };
}

async function codeFrom(response: Response): Promise<string> {
  expect(response.status).toBe(200);
  return ((await response.json()) as { code: string }).code;
}

describe("origins", () => {
  it("tells the app's web views from the website", () => {
    expect(isAppOrigin(APP)).toBe(true);
    expect(isAppOrigin("https://localhost")).toBe(true);
    expect(isAppOrigin(SITE)).toBe(false);
    expect(isSiteOrigin(SITE)).toBe(true);
    expect(isSiteOrigin("https://localhost")).toBe(false);
    expect(isSiteOrigin("http://practicelabmusic.com")).toBe(false);
  });
});

describe("parseServiceAccount", () => {
  it("reads a key file's email and private key, and nothing else", () => {
    expect(parseServiceAccount(KEY_JSON)?.clientEmail).toBe(EMAIL);
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount("")).toBeNull();
    expect(parseServiceAccount("not json")).toBeNull();
    expect(
      parseServiceAccount(JSON.stringify({ client_email: EMAIL })),
    ).toBeNull();
  });
});

describe("codes", () => {
  it("are 43 base64url characters and differ every time", () => {
    const a = newCode();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newCode()).not.toBe(a);
  });
});

describe("the switch", () => {
  it("says off when SIGN_IN_HANDOFF isn't true", async () => {
    const t = setup({ enabled: false });
    const response = await t.create("apple");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "off" });
    expect((await t.redeem(newCode())).status).toBe(503);
  });

  it("says off without a usable key", async () => {
    for (const key of [
      undefined,
      "{}",
      JSON.stringify({
        client_email: EMAIL,
        private_key:
          "-----BEGIN PRIVATE KEY-----\nnope\n-----END PRIVATE KEY-----",
      }),
    ]) {
      const t = setup({ key });
      expect((await t.create("apple")).status).toBe(503);
    }
  });
});

describe("create", () => {
  it("gives a signed-in app a code and stores only its hash", async () => {
    const t = setup();
    const response = await t.create("apple");
    expect(response.headers.get("access-control-allow-origin")).toBe(APP);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as {
      code: string;
      expiresInMs: number;
    };
    expect(body.expiresInMs).toBe(CODE_TTL_MS);
    expect(await t.store.madeSince("u-apple", 0)).toBe(1);
    // The table holds the hash: the code itself can't be looked up.
    expect(await t.store.use(body.code, t.now())).toBeNull();
    expect(await t.store.use(await hashCode(body.code), t.now())).toBe(
      "u-apple",
    );
  });

  it("refuses the signed out, other origins and sessions that came from a handoff", async () => {
    const t = setup();
    expect((await t.create(null)).status).toBe(401);
    expect((await t.create("nobody")).status).toBe(401);
    expect((await t.create("apple", SITE)).status).toBe(403);
    expect((await t.create("apple", "https://evil.example")).status).toBe(403);
    expect((await t.create("custom")).status).toBe(403);
    expect(await t.store.madeSince("u-apple", 0)).toBe(0);
  });

  it("allows CREATE_LIMIT codes per account in ten minutes", async () => {
    const t = setup();
    for (let i = 0; i < CREATE_LIMIT; i++)
      await codeFrom(await t.create("apple"));
    expect((await t.create("apple")).status).toBe(429);
    // Another account isn't held back, and the first can go on after the window.
    await codeFrom(await t.create("google"));
    t.tick(10 * 60_000 + 1);
    await codeFrom(await t.create("apple"));
  });
});

describe("redeem", () => {
  it("trades a code once for a Firebase custom token for its account", async () => {
    const t = setup();
    const code = await codeFrom(await t.create("apple"));
    const response = await t.redeem(code);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe(SITE);
    const { customToken } = (await response.json()) as { customToken: string };
    const { payload, protectedHeader } = await jwtVerify(customToken, PUBLIC, {
      issuer: EMAIL,
      subject: EMAIL,
      audience: AUDIENCE,
      currentDate: new Date(t.now()),
    });
    expect(protectedHeader.alg).toBe("RS256");
    expect(payload.uid).toBe("u-apple");
    expect(payload.exp! - payload.iat!).toBe(CUSTOM_TOKEN_TTL_S);
    // Used: a second try, or a copy of the link, gets nothing.
    const again = await t.redeem(code);
    expect(again.status).toBe(400);
    expect(await again.json()).toEqual({ status: "invalid" });
  });

  it("refuses an expired code, an unknown one and a malformed one alike", async () => {
    const t = setup();
    const code = await codeFrom(await t.create("google"));
    t.tick(CODE_TTL_MS);
    expect((await t.redeem(code)).status).toBe(400);
    expect((await t.redeem(newCode())).status).toBe(400);
    for (const bad of ["short", 42, null, `${newCode()}x`])
      expect((await t.redeem(bad)).status).toBe(400);
  });

  it("only from the website, never the app or another site", async () => {
    const t = setup();
    const code = await codeFrom(await t.create("apple"));
    expect((await t.redeem(code, APP)).status).toBe(403);
    expect((await t.redeem(code, "https://evil.example")).status).toBe(403);
    // Still unused after the refusals.
    expect((await t.redeem(code)).status).toBe(200);
  });

  it("lets only one of two redeems at once win", async () => {
    const t = setup();
    const code = await codeFrom(await t.create("apple"));
    const statuses = (await Promise.all([t.redeem(code), t.redeem(code)])).map(
      (r) => r.status,
    );
    expect(statuses.sort()).toEqual([200, 400]);
  });

  it("deletes day-old rows as new codes are made", async () => {
    const t = setup();
    await codeFrom(await t.create("apple"));
    t.tick(24 * 60 * 60_000 + 1);
    await codeFrom(await t.create("google"));
    expect(await t.store.madeSince("u-apple", 0)).toBe(0);
    expect(await t.store.madeSince("u-google", 0)).toBe(1);
  });
});
