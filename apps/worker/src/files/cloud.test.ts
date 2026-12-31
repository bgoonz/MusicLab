import { describe, expect, it, vi } from "vitest";
import type { VerifiedUser } from "../accounts/auth";
import {
  CloudConnections,
  DRIVE_SCOPE,
  START_LIMIT,
  START_TTL_MS,
  TOKEN_LIMIT,
  TOKEN_WINDOW_MS,
  UNUSED_MS,
  cloudDeps,
  createCloudApp,
  forgetDeletedAccount,
  vaultFrom,
  type CloudDeps,
} from "./cloud";
import { d1 } from "../test-d1";

const SITE = "https://practicelabmusic.com";
const IOS = "capacitor://localhost";
const ORIGINS = [SITE, "https://practice-lab-dev-9d0aa3.web.app", IOS];
const KEY = btoa("k".repeat(32));

const USERS: Record<string, VerifiedUser> = {
  ana: { uid: "u-ana", signInProvider: "google.com", googleId: "1001" },
  apple: { uid: "u-apple", signInProvider: "apple.com" },
  ben: { uid: "u-ben", signInProvider: "google.com", googleId: "1002" },
};

/** Google's four addresses. A code is the Google account's name; what it answers can be changed. */
function fakeGoogle() {
  const state = {
    scope: DRIVE_SCOPE,
    refresh: true,
    ended: new Set<string>(),
    revoked: [] as string[],
    down: false,
    asked: [] as { url: string; body: URLSearchParams }[],
  };
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });
  // Called on its own, as Workers need: `this` must not be an options object.
  const send = async function (
    this: unknown,
    input: RequestInfo | URL,
    init?: RequestInit,
  ) {
    if (this !== undefined) throw new TypeError("Illegal invocation");
    const url = String(input);
    const body = new URLSearchParams(String(init?.body ?? ""));
    state.asked.push({ url, body });
    if (state.down) return answer({}, 503);
    if (url.includes("/drive/v3/about")) {
      const token = new Headers(init?.headers).get("authorization")!;
      return answer({ user: { permissionId: token.split(":")[1] } });
    }
    if (url.endsWith("/revoke")) {
      state.revoked.push(body.get("token")!);
      return answer({});
    }
    if (body.get("grant_type") === "refresh_token") {
      const key = body.get("refresh_token")!;
      if (state.ended.has(key)) return answer({ error: "invalid_grant" }, 400);
      return answer({ access_token: `at:${key.slice(3)}`, expires_in: 3599 });
    }
    const who = body.get("code")!;
    return answer({
      access_token: `at:${who}`,
      ...(state.refresh ? { refresh_token: `rt:${who}` } : {}),
      scope: state.scope,
    });
  } as typeof fetch;
  return { state, send };
}

function setup(over: Partial<CloudDeps> = {}) {
  let clock = Date.parse("2026-12-29T12:00:00Z");
  const google = fakeGoogle();
  const db = d1();
  const deps: CloudDeps = {
    store: new CloudConnections(db),
    verify: async (token) => USERS[token] ?? null,
    origins: ORIGINS,
    platforms: ["web"],
    everyone: true,
    staff: [],
    client: {
      id: "client-id",
      secret: "client-secret",
      redirectUri: `${SITE}/files/connect`,
    },
    vault: () => vaultFrom(KEY),
    fetch: google.send,
    now: () => clock,
    ...over,
  };
  const app = createCloudApp(deps);
  const call = (
    path: string,
    who: string | null,
    body?: unknown,
    origin = SITE,
  ) =>
    app.request(`/cloud/${path}`, {
      method: path === "connections" ? "GET" : "POST",
      headers: {
        Origin: origin,
        ...(who ? { Authorization: `Bearer ${who}` } : {}),
      },
      ...(path === "connections" ? {} : { body: JSON.stringify(body ?? {}) }),
    });
  const start = async (who: string, origin = SITE) => {
    const response = await call("start", who, {}, origin);
    expect(response.status).toBe(200);
    const { url } = (await response.json()) as { url: string };
    return new URL(url);
  };
  /** The whole press: Google's screen allowed with `account`. */
  const connect = async (who: string, account = who) => {
    const state = (await start(who)).searchParams.get("state");
    return call("finish", who, { state, code: account });
  };
  const connected = async (who: string, account = who) => {
    const response = await connect(who, account);
    expect(response.status).toBe(200);
    return ((await response.json()) as { connection: { id: string } })
      .connection.id;
  };
  const rows = async () =>
    (await db.prepare("SELECT * FROM cloud_connections").all()).results;
  return {
    ...google,
    db,
    deps,
    call,
    start,
    connect,
    connected,
    rows,
    tick: (ms: number) => {
      clock += ms;
    },
    now: () => clock,
  };
}
const json = async (response: Response | Promise<Response>) =>
  (await (await response).json()) as Record<string, unknown>;

describe("connecting Google Drive", () => {
  it("asks Google for this one permission, with their account filled in", async () => {
    const t = setup();
    const { searchParams } = await t.start("ana");
    expect(Object.fromEntries(searchParams)).toMatchObject({
      client_id: "client-id",
      redirect_uri: `${SITE}/files/connect`,
      scope: DRIVE_SCOPE,
      access_type: "offline",
      prompt: "consent",
      login_hint: "1001",
      code_challenge_method: "S256",
    });
    expect(searchParams.get("code_challenge")).toMatch(/^[\w-]{43}$/);
  });

  it("lets someone signed in with Apple pick the Google account", async () => {
    const { searchParams } = await setup().start("apple");
    expect(searchParams.get("prompt")).toBe("select_account consent");
    expect(searchParams.has("login_hint")).toBe(false);
  });

  it("then gives every device of the account its connection and a token", async () => {
    const t = setup();
    const id = await t.connected("ana");
    expect(await json(t.call("connections", "ana"))).toEqual({
      googleAccount: true,
      available: ["google-drive"],
      canMove: false,
      connections: [
        {
          service: "google-drive",
          id,
          connectedAt: t.now(),
          ended: false,
          inUse: true,
          chosenAt: null,
        },
      ],
    });
    const token = await t.call("token", "ana");
    expect(token.headers.get("cache-control")).toBe("no-store");
    expect(await json(token)).toEqual({
      accessToken: "at:ana",
      expiresInMs: 3_599_000,
      connection: id,
    });
    const other = await json(t.call("connections", "ben"));
    expect(other.connections).toEqual([]);
    expect((await t.call("token", "ben")).status).toBe(404);
  });

  it("keeps the key encrypted, and no name or address", async () => {
    const t = setup();
    await t.connected("ana");
    const [row] = await t.rows();
    expect(JSON.stringify(row)).not.toContain("rt:");
    expect(Object.keys(row!).sort()).toEqual(
      [
        "account_tag",
        "chosen_at",
        "connection_id",
        "created_at",
        "key_version",
        "token",
        "uid",
        "used_at",
        "window_count",
        "window_start",
        "service",
      ].sort(),
    );
    const vault = (await vaultFrom(KEY))!;
    const sealed = row!.token as string;
    expect(await vault.open(sealed, "u-ana|google-drive")).toBe("rt:ana");
    // Copied into another account's row, or read with another key, it is useless.
    expect(await vault.open(sealed, "u-ben|google-drive")).toBeNull();
    const other = (await vaultFrom(btoa("x".repeat(32))))!;
    expect(await other.open(sealed, "u-ana|google-drive")).toBeNull();
  });

  it("finishes only for the account and place that started it, once, in time", async () => {
    const t = setup({ platforms: ["web", "ios"] });
    const state = (await t.start("ana")).searchParams.get("state");
    const finish = (who: string, origin = SITE, use = state) =>
      t.call("finish", who, { state: use, code: "evil" }, origin);
    expect((await finish("ben")).status).toBe(400);
    expect((await finish("ana", IOS)).status).toBe(400);
    expect((await finish("ana", SITE, "a".repeat(43))).status).toBe(400);
    expect(t.state.asked).toEqual([]);
    expect((await finish("ana")).status).toBe(200);
    expect((await finish("ana")).status).toBe(400);
    const late = (await t.start("ana")).searchParams.get("state");
    t.tick(START_TTL_MS + 1);
    expect((await finish("ana", SITE, late)).status).toBe(400);
  });

  it("never connects by half", async () => {
    const t = setup();
    t.state.scope = "openid";
    expect(await json(t.connect("ana"))).toEqual({ status: "not_allowed" });
    t.state.scope = DRIVE_SCOPE;
    t.state.refresh = false;
    expect((await t.connect("ana")).status).toBe(502);
    t.state.refresh = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const state = (await t.start("ana")).searchParams.get("state");
    t.state.down = true;
    expect((await t.call("finish", "ana", { state, code: "ana" })).status).toBe(
      502,
    );
    expect(await t.rows()).toEqual([]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(state);
    warn.mockRestore();
  });

  it("is the same connection again for the same Google account, another for another", async () => {
    const t = setup();
    const first = await t.connected("ana");
    await t.call("disconnect", "ana");
    expect(await t.connected("ana")).toBe(first);
    expect(t.state.revoked).toEqual(["rt:ana"]);
    expect(await t.connected("ana", "work")).not.toBe(first);
    // The first Google account's key is cancelled, not left behind.
    expect(t.state.revoked).toEqual(["rt:ana", "rt:ana"]);
    expect(await t.rows()).toHaveLength(1);
  });
});

describe("who may, and how often", () => {
  it.each([
    ["off", { platforms: [] }],
    ["off, though it was for everyone", { platforms: [], everyone: true }],
    ["on for iPhone only", { platforms: ["ios"] }],
    ["for staff only", { everyone: false, staff: ["u-ben"] }],
    ["without the client", { client: null }],
    ["without its key", { vault: () => vaultFrom("short") }],
  ] satisfies [string, Partial<CloudDeps>][])(
    "offers nothing when it is %s, and still disconnects",
    async (_, over) => {
      const t = setup();
      await t.connected("ana");
      const off = setup({ ...over, store: t.deps.store });
      expect((await json(off.call("connections", "ana"))).available).toEqual(
        [],
      );
      for (const path of ["start", "finish", "token"])
        expect((await off.call(path, "ana")).status).toBe(503);
      expect(await json(off.call("disconnect", "ana"))).toMatchObject({
        removed: 1,
      });
      expect(await t.rows()).toEqual([]);
    },
  );

  it("shows it to staff before everyone", async () => {
    const t = setup({ everyone: false, staff: ["u-ana"] });
    expect((await json(t.call("connections", "ana"))).available).toHaveLength(
      1,
    );
  });

  it("refuses other sites, signed-out visitors and the site's other addresses", async () => {
    const t = setup();
    expect(
      (await t.call("token", "ana", {}, "https://evil.example")).status,
    ).toBe(403);
    expect((await t.call("token", null)).status).toBe(401);
    expect((await t.call("token", "nobody")).status).toBe(401);
    expect((await t.call("start", "ana", {}, ORIGINS[1])).status).toBe(403);
  });

  it("limits starts and tokens per account, two at once included", async () => {
    const t = setup();
    const many = (path: string, count: number) =>
      Promise.all(Array.from({ length: count }, () => t.call(path, "ana")));
    const starts = await many("start", START_LIMIT + 2);
    expect(starts.filter((r) => r.status === 429)).toHaveLength(2);
    t.tick(TOKEN_WINDOW_MS + 1);
    await t.connected("ana");
    const tokens = await many("token", TOKEN_LIMIT + 3);
    expect(tokens.filter((r) => r.status === 429)).toHaveLength(3);
    t.tick(TOKEN_WINDOW_MS + 1);
    expect((await t.call("token", "ana")).status).toBe(200);
  });
});

describe("the end of a connection", () => {
  it("asks to connect again once Google ended the key, not when Google is down", async () => {
    const t = setup();
    await t.connected("ana");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    t.state.down = true;
    expect((await t.call("token", "ana")).status).toBe(502);
    t.state.down = false;
    expect((await t.call("token", "ana")).status).toBe(200);
    t.state.ended.add("rt:ana");
    expect(await json(t.call("token", "ana"))).toEqual({ status: "ended" });
    expect(await json(t.call("connections", "ana"))).toMatchObject({
      connections: [{ ended: true }],
    });
    warn.mockRestore();
  });

  it("isn't cancelled at Google while another account uses the same Drive", async () => {
    const t = setup();
    await t.connected("ana", "shared");
    await t.connected("ben", "shared");
    expect(await json(t.call("disconnect", "ana"))).toEqual({
      removed: 1,
      cancelled: false,
    });
    expect(t.state.revoked).toEqual([]);
    expect(await json(t.call("disconnect", "ben"))).toEqual({
      removed: 1,
      cancelled: true,
    });
    expect(t.state.revoked).toEqual(["rt:shared"]);
  });

  it("comes with deleting the account, in every build, and only then", async () => {
    const t = setup();
    await t.connected("ana");
    const refund = (who: string, body: string) =>
      forgetDeletedAccount(
        new Request("https://worker/free/credits/refund", {
          method: "POST",
          headers: { Authorization: `Bearer ${who}` },
          body,
        }),
        t.deps,
      );
    await refund(
      "ana",
      JSON.stringify({ reason: "requested", note: "account_deleted" }),
    );
    await refund("nobody", JSON.stringify({ reason: "account_deleted" }));
    expect(await t.rows()).toHaveLength(1);
    await refund("ana", JSON.stringify({ reason: "account_deleted" }));
    expect(await t.rows()).toEqual([]);
    expect(t.state.revoked).toEqual(["rt:ana"]);
  });

  it("is swept after six months without use", async () => {
    const t = setup();
    await t.connected("ana");
    await t.deps.store.sweep(t.now() + UNUSED_MS - 1);
    expect(await t.rows()).toHaveLength(1);
    await t.deps.store.sweep(t.now() + UNUSED_MS + 1);
    expect(await t.rows()).toEqual([]);
  });
});

describe("the settings", () => {
  it("are off as shipped, and need every part", async () => {
    const verify = async () => null;
    const env = {
      APP_ORIGINS: ORIGINS.join(","),
      CLOUD_SYNC: "",
      GOOGLE_DRIVE_CLIENT_ID: "",
    };
    const off = cloudDeps(env, d1(), verify);
    expect(off).toMatchObject({ platforms: [], everyone: false, client: null });
    expect(await off.vault()).toBeNull();
    const on = cloudDeps(
      {
        ...env,
        CLOUD_SYNC: "web, ios",
        GOOGLE_DRIVE_CLIENT_ID: "id",
        GOOGLE_DRIVE_CLIENT_SECRET: "secret",
      },
      d1(),
      verify,
    );
    expect(on.platforms).toEqual(["web", "ios"]);
    expect(on.client?.redirectUri).toBe(`${SITE}/files/connect`);
  });
});
