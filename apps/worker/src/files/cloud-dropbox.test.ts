import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withSettings } from "../settings";
import { d1 } from "../test-d1";
import {
  CloudConnections,
  DRIVE_SCOPE,
  SWEEP_CANCELS,
  UNUSED_MS,
  cloudDeps,
  createCloudApp,
  forgetDeletedAccount,
  sweepUnused,
  vaultFrom,
  type CloudDeps,
} from "./cloud";
import { DROPBOX_SCOPES } from "./dropbox";

/** Dropbox in the My files connection, beside Google Drive, whose own tests are in cloud.test.ts. */

const SITE = "https://practicelabmusic.com";
const DROPBOX = { service: "dropbox" };

/** Both services: a code is the cloud account's name, and each code gives a key of its own. */
function fakeServices() {
  const state = { revoked: [] as string[], ended: new Set<string>(), keys: 0 };
  const answer = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });
  const send = (async (input, init) => {
    const url = new URL(String(input));
    const body = new URLSearchParams(String(init?.body ?? ""));
    const token = new Headers(init?.headers).get("authorization")?.slice(7);
    const key = body.get("refresh_token");
    const who = body.get("code");
    if (url.host.endsWith("dropboxapi.com")) {
      if (url.pathname.endsWith("/revoke")) {
        state.revoked.push(token!.slice(3));
        state.ended.add(token!.slice(3));
        return answer(null);
      }
      if (key && state.ended.has(key))
        return answer({ error: "invalid_grant" }, 400);
      if (key) return answer({ access_token: `at:${key}`, expires_in: 14_400 });
      return answer({
        access_token: "at",
        refresh_token: `dropbox-${who}-${++state.keys}`,
        account_id: `dbid:${who}`,
        scope: DROPBOX_SCOPES.join(" "),
      });
    }
    if (url.pathname.includes("/about"))
      return answer({ user: { permissionId: token } });
    if (url.pathname.endsWith("/revoke")) {
      state.revoked.push(body.get("token")!);
      return answer({});
    }
    return answer({
      access_token: `google-${who ?? key}`,
      refresh_token: `google-${who ?? key}`,
      scope: DRIVE_SCOPE,
    });
  }) as typeof fetch;
  return { state, send };
}

const client = {
  id: "id",
  secret: "secret",
  redirectUri: `${SITE}/files/connect`,
};
const on = { platforms: ["web"], everyone: true, client };

function setup(over: Partial<CloudDeps> = {}, db = d1()) {
  let clock = Date.parse("2026-12-29T12:00:00Z");
  const services = fakeServices();
  const deps: CloudDeps = {
    ...on,
    dropbox: on,
    store: new CloudConnections(db),
    verify: async (token) => ({ uid: `u-${token}`, signInProvider: "x" }),
    origins: [SITE],
    staff: [],
    vault: () => vaultFrom(btoa("k".repeat(32))),
    fetch: services.send,
    now: () => clock,
    ...over,
  };
  const app = createCloudApp(deps);
  const call = async (path: string, who: string, body?: object) => {
    const response = await app.request(`/cloud/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Origin: deps.origins[0]!, Authorization: `Bearer ${who}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return {
      status: response.status,
      body: (await response.json()) as Record<string, unknown>,
    };
  };
  const start = async (who: string, service: object) =>
    new URL(String((await call("start", who, service)).body.url));
  const connect = async (who: string, account = who, service = DROPBOX) => {
    const state = (await start(who, service)).searchParams.get("state");
    const { status, body } = await call("finish", who, {
      state,
      code: account,
    });
    expect(status).toBe(200);
    return (body.connection as { id: string }).id;
  };
  const rows = async () =>
    (
      await db
        .prepare("SELECT uid, service FROM cloud_connections ORDER BY service")
        .all<{ uid: string; service: string }>()
    ).results.map(({ uid, service }) => `${uid} ${service}`);
  const later = (ms: number) => (clock += ms);
  return { ...services, db, deps, call, start, connect, rows, later };
}

describe("connecting Dropbox", () => {
  it("goes to Dropbox's screen, and gives devices its tokens", async () => {
    const t = setup();
    expect((await t.start("ana", DROPBOX)).host).toBe("www.dropbox.com");
    const id = await t.connect("ana");
    expect((await t.call("token", "ana", DROPBOX)).body).toEqual({
      accessToken: "at:dropbox-ana-1",
      expiresInMs: 14_400_000,
      connection: id,
    });
    expect((await t.call("connections", "ana")).body).toMatchObject({
      available: ["google-drive", "dropbox"],
      connections: [{ service: "dropbox", id, ended: false }],
    });
    const [row] = (await t.db.prepare("SELECT * FROM cloud_connections").all())
      .results;
    expect(JSON.stringify(row)).not.toContain("dropbox-ana");
    expect(JSON.stringify(row)).not.toContain("dbid:");
  });

  it("is a connection beside Google Drive, not instead of it", async () => {
    const t = setup();
    await t.connect("ana");
    await t.connect("ana", "ana", { service: "google-drive" });
    expect(await t.rows()).toEqual(["u-ana dropbox", "u-ana google-drive"]);
    // Nothing said is Drive, as the website asks today.
    expect((await t.call("token", "ana", {})).body.accessToken).toMatch(
      /^google-/,
    );
    const drive = { service: "google-drive" };
    expect((await t.call("disconnect", "ana", drive)).body).toEqual({
      removed: 1,
      cancelled: true,
    });
    expect(await t.rows()).toEqual(["u-ana dropbox"]);
    expect(t.state.revoked).toEqual([expect.stringMatching(/^google-/)]);
  });

  it("refuses a service it doesn't know", async () => {
    const t = setup();
    for (const path of ["start", "token", "disconnect"])
      expect((await t.call(path, "ana", { service: "box" })).status).toBe(400);
  });

  it("asks to connect again once Dropbox ended the key", async () => {
    const t = setup();
    await t.connect("ana");
    t.state.ended.add("dropbox-ana-1");
    expect((await t.call("token", "ana", DROPBOX)).status).toBe(409);
    expect((await t.call("connections", "ana")).body).toMatchObject({
      connections: [{ ended: true }],
    });
  });
});

describe("Dropbox's own switch", () => {
  it.each([
    ["Dropbox off", { dropbox: { ...on, platforms: [] } }, ["google-drive"]],
    ["Dropbox left out", { dropbox: undefined }, ["google-drive"]],
    [
      "Dropbox for staff",
      { dropbox: { ...on, everyone: false } },
      ["google-drive"],
    ],
    ["no Dropbox app", { dropbox: { ...on, client: null } }, ["google-drive"]],
    ["Drive off", { platforms: [] }, ["dropbox"]],
  ] satisfies [string, Partial<CloudDeps>, string[]][])(
    "with %s",
    async (_, over, available) => {
      const t = setup(over);
      expect((await t.call("connections", "ana")).body.available).toEqual(
        available,
      );
      const off = available[0] === "dropbox" ? {} : DROPBOX;
      for (const path of ["start", "token"])
        expect((await t.call(path, "ana", off)).status).toBe(503);
    },
  );

  it("doesn't finish a start of a service that was switched off since", async () => {
    const t = setup();
    const state = (await t.start("ana", DROPBOX)).searchParams.get("state");
    const off = setup({ dropbox: { ...on, platforms: [] } }, t.db);
    expect(
      (await off.call("finish", "ana", { state, code: "ana" })).status,
    ).toBe(503);
    expect(await t.rows()).toEqual([]);
  });

  it("needs its key, its secret and the platform", () => {
    const env = { APP_ORIGINS: SITE, DROPBOX_APP_KEY: "id" };
    const none = async () => null;
    expect(cloudDeps(env, d1(), none).dropbox).toEqual({
      platforms: [],
      everyone: false,
      client: null,
    });
    const set = {
      ...env,
      DROPBOX_APP_SECRET: "secret",
      CLOUD_SYNC_DROPBOX: "web",
    };
    const deps = cloudDeps(set, d1(), none);
    expect(deps.dropbox).toEqual({
      platforms: ["web"],
      everyone: false,
      client,
    });
    expect(deps).toMatchObject({ platforms: [], client: null });
  });
});

// The settings a deploy uses, so a change that would show Dropbox to more people fails here.
describe("as shipped (wrangler.toml, settings.ts)", () => {
  const IOS = "capacitor://localhost";
  const toml = readFileSync(
    new URL("../../wrangler.toml", import.meta.url),
    "utf8",
  );
  const shipped = Object.fromEntries(
    [...toml.matchAll(/^([A-Z0-9_]+)\s*=\s*"([^"\r\n]*)"/gm)].map((m) => [
      m[1]!,
      m[2]!,
    ]),
  );
  /** What each person is told, with Bryan's secrets for Drive in place and `more` on top. */
  const told = async (more: object, who: string, origin = SITE) => {
    const deps = cloudDeps(
      withSettings({
        ...shipped,
        APP_ORIGINS: `${SITE},${IOS}`,
        STAFF_UIDS: "u-staff",
        GOOGLE_DRIVE_CLIENT_SECRET: "secret",
        CLOUD_TOKEN_KEY: btoa("k".repeat(32)),
        ...more,
      }),
      d1(),
      async (token) => ({ uid: `u-${token}`, signInProvider: "x" }),
    );
    const response = await createCloudApp(deps).request("/cloud/connections", {
      headers: { Origin: origin, Authorization: `Bearer ${who}` },
    });
    return (await response.json()) as { available: string[]; canMove: boolean };
  };
  const offered = async (...asked: Parameters<typeof told>) =>
    (await told(...asked)).available;
  const both = { DROPBOX_APP_KEY: "key", DROPBOX_APP_SECRET: "secret" };

  it("offers both services to every account on the website, and nothing in the iPhone app yet", async () => {
    for (const who of ["staff", "ana"]) {
      expect(await offered(both, who)).toEqual(["google-drive", "dropbox"]);
      expect(await offered(both, who, IOS)).toEqual([]);
    }
  });

  it("offers nobody to move their files yet, and then staff first, on the website, with both services on", async () => {
    const may = async (...asked: Parameters<typeof told>) =>
      (await told(...asked)).canMove;
    const staff = { ...both, CLOUD_MOVE: "staff" };
    const everyone = { ...both, CLOUD_MOVE: "everyone" };
    expect(await may(both, "staff")).toBe(false);
    expect(await may({ ...both, CLOUD_MOVE: "true" }, "staff")).toBe(false);
    expect(await may(staff, "staff")).toBe(true);
    expect(await may(staff, "ana")).toBe(false);
    expect(await may(everyone, "ana")).toBe(true);
    expect(await may(everyone, "ana", IOS)).toBe(false);
    expect(await may({ CLOUD_MOVE: "everyone" }, "ana")).toBe(false);
  });

  it.each([
    ["the key", { ...both, DROPBOX_APP_KEY: "" }],
    ["the secret", { ...both, DROPBOX_APP_SECRET: undefined }],
  ])("offers only Drive, as before, without %s", async (_, more) => {
    expect(await offered(more, "ana")).toEqual(["google-drive"]);
  });
});

describe("which of two connections is in use", () => {
  const DRIVE = { service: "google-drive" };
  /** Drive, and Dropbox a day later. */
  const two = async () => {
    const t = setup();
    await t.connect("ana", "ana", DRIVE);
    t.later(86_400_000);
    await t.connect("ana");
    const list = async () =>
      (await t.call("connections", "ana")).body.connections as {
        service: string;
        inUse: boolean;
        chosenAt: number | null;
      }[];
    /** The services in the answer's order, the one in use with a star. */
    const used = async () =>
      (await list()).map(({ service, inUse }) =>
        inUse ? `${service}*` : service,
      );
    return { ...t, list, used };
  };

  it("is the one connected longest, whatever is connected later or again", async () => {
    const t = await two();
    expect(await t.used()).toEqual(["google-drive*", "dropbox"]);
    t.later(1_000);
    await t.connect("ana", "ana", DRIVE);
    await t.connect("ana", "another", DRIVE);
    expect(await t.used()).toEqual(["google-drive*", "dropbox"]);
    expect((await t.list()).map(({ chosenAt }) => chosenAt)).toEqual([
      null,
      null,
    ]);
  });

  it("is the one the musician chose last, on every device, and back again", async () => {
    const t = await two();
    expect(await t.call("use", "ana", DROPBOX)).toEqual({
      status: 200,
      body: { status: "ok" },
    });
    expect(await t.used()).toEqual(["google-drive", "dropbox*"]);
    const [, { chosenAt } = { chosenAt: null }] = await t.list();
    expect(chosenAt).toBe(t.deps.now!());
    // Sent again after no answer, it is still the first press.
    t.later(5_000);
    await t.call("use", "ana", DROPBOX);
    expect((await t.list())[1]!.chosenAt).toBe(chosenAt);
    // Connected again, the same account or another, it stays in use.
    await t.connect("ana");
    await t.connect("ana", "another");
    expect(await t.used()).toEqual(["google-drive", "dropbox*"]);

    // Even with a clock that went back.
    t.later(-60_000);
    await t.call("use", "ana", DRIVE);
    expect(await t.used()).toEqual(["google-drive*", "dropbox"]);
  });

  it("is the other one once that is disconnected, and a new connection was never chosen", async () => {
    const t = await two();
    await t.call("use", "ana", DROPBOX);
    await t.call("disconnect", "ana", DROPBOX);
    expect(await t.used()).toEqual(["google-drive*"]);
    await t.connect("ana");
    expect(await t.used()).toEqual(["google-drive*", "dropbox"]);
  });

  it("stays known as chosen after the other is disconnected, until another account takes its place", async () => {
    const t = await two();
    await t.call("use", "ana", DROPBOX);
    await t.call("disconnect", "ana", DRIVE);
    await t.connect("ana");
    expect(await t.list()).toMatchObject([
      { service: "dropbox", inUse: true, chosenAt: expect.any(Number) },
    ]);
    await t.connect("ana", "another");
    expect(await t.list()).toMatchObject([{ inUse: true, chosenAt: null }]);
  });

  it("can only be one that is connected, of the account that asks", async () => {
    const t = setup();
    await t.connect("ana");
    expect((await t.call("use", "ben", DROPBOX)).status).toBe(404);
    expect((await t.call("use", "ana", DRIVE)).status).toBe(404);
    for (const wrong of [{}, { service: "icloud" }])
      expect((await t.call("use", "ana", wrong)).status).toBe(400);
    const chosen = await t.db
      .prepare("SELECT 1 FROM cloud_connections WHERE chosen_at IS NOT NULL")
      .all();
    expect(chosen.results).toEqual([]);

    t.state.ended.add("dropbox-ana-1");
    await t.call("token", "ana", DROPBOX);
    expect((await t.call("use", "ana", DROPBOX)).status).toBe(409);
    const off = setup({ dropbox: { ...on, platforms: [] } }, t.db);
    expect((await off.call("use", "ana", DROPBOX)).status).toBe(503);
  });

  it("can be chosen with the move switched off, for a copy finished before", async () => {
    const t = await two();
    expect(t.deps.move).toBeUndefined();
    expect((await t.call("use", "ana", DROPBOX)).status).toBe(200);
  });
});

describe("the iPhone app", () => {
  const IOS = "capacitor://localhost";
  const app = (platforms: string[]) =>
    setup({ origins: [IOS], platforms, dropbox: { ...on, platforms } });

  it.each([DROPBOX, { service: "google-drive" }])(
    "connects $service through the website's page, which can tell whose start it is",
    async (service) => {
      const t = app(["web", "ios"]);
      const url = await t.start("ana", service);
      expect(url.searchParams.get("redirect_uri")).toBe(client.redirectUri);
      expect(url.searchParams.get("state")).toMatch(/^ios\.[\w-]{43}$/);
      await t.connect("ana", "ana", service);
      expect(await t.rows()).toEqual([`u-ana ${service.service}`]);
    },
  );

  it("can't have its start finished on the website, whatever the state says", async () => {
    const t = app(["web", "ios"]);
    const state = (await t.start("ana", DROPBOX)).searchParams.get("state")!;
    const web = setup({}, t.db);
    for (const said of [state, state.slice("ios.".length), `web.${state}`])
      expect(
        (await web.call("finish", "ana", { state: said, code: "ana" })).status,
      ).toBe(400);
    expect(await t.rows()).toEqual([]);
  });

  it("is offered nothing while the settings name only the website", async () => {
    const t = app(["web"]);
    expect((await t.call("connections", "ana")).body.available).toEqual([]);
    expect((await t.call("start", "ana", DROPBOX)).status).toBe(503);
  });
});

describe("the end of a Dropbox key", () => {
  it("comes for every service when none is named, as before deleting the account", async () => {
    const t = setup();
    await t.connect("ana");
    await t.connect("ana", "ana", { service: "google-drive" });
    await t.connect("ben");
    expect((await t.call("disconnect", "ana", {})).body).toEqual({
      removed: 2,
      cancelled: true,
    });
    expect(await t.rows()).toEqual(["u-ben dropbox"]);
  });

  it("cancels the key it replaces, and only that one", async () => {
    const t = setup();
    const first = await t.connect("ana", "shared");
    await t.connect("ben", "shared");
    expect(await t.connect("ana", "shared")).toBe(first);
    expect(t.state.revoked).toEqual(["dropbox-shared-1"]);
    expect((await t.call("token", "ana", DROPBOX)).status).toBe(200);
    // Another account's connection to the same Dropbox goes on.
    expect((await t.call("disconnect", "ana", DROPBOX)).body).toEqual({
      removed: 1,
      cancelled: true,
    });
    expect((await t.call("token", "ben", DROPBOX)).status).toBe(200);
  });

  it("comes with deleting the account, like Drive's", async () => {
    const t = setup();
    await t.connect("ana");
    await t.connect("ana", "ana", { service: "google-drive" });
    const request = new Request("https://worker/free/credits/refund", {
      method: "POST",
      headers: { Authorization: "Bearer ana" },
      body: JSON.stringify({ reason: "account_deleted" }),
    });
    await forgetDeletedAccount(request, t.deps);
    expect(await t.rows()).toEqual([]);
    expect(t.state.revoked).toHaveLength(2);
  });

  it("is cancelled at Dropbox after six months without use, some each day", async () => {
    const t = setup();
    const start = t.deps.now!();
    for (let who = 0; who <= SWEEP_CANCELS; who++) await t.connect(`u${who}`);
    await t.connect("drive", "drive", { service: "google-drive" });
    await sweepUnused(t.deps, start + UNUSED_MS - 1);
    expect(t.state.revoked).toEqual([]);
    await sweepUnused(t.deps, start + UNUSED_MS + 1);
    // Google ended its own.
    expect(t.state.revoked).toHaveLength(SWEEP_CANCELS);
    expect(await t.rows()).toHaveLength(1);
    await sweepUnused(t.deps, start + UNUSED_MS + 1);
    expect(await t.rows()).toEqual([]);
    expect(t.state.revoked).toHaveLength(SWEEP_CANCELS + 1);
  });
});
