import { describe, expect, it, vi } from "vitest";
import { createFreeApp } from "../app";
import { readConfig } from "../config";
import { FreeStore } from "../ai/store";
import { d1 } from "../test-d1";
import {
  DEFAULT_FROM,
  FRESH_SIGN_IN_MS,
  WelcomeEmailStore,
  firstName,
  sendWelcome,
  welcomeConfig,
  welcomeMessage,
  type WelcomeClaims,
  type WelcomeConfig,
} from "./welcome-email";

const NOW = Date.parse("2026-12-09T15:00:00Z");
const SITE = "https://practicelabmusic.com";

/** A fake Resend: records each request, answers with `status` (or throws when `status` is "throw"). */
function fakeResend(status: number | "throw" = 200) {
  const sent: {
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
  }[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    if (status === "throw") throw new TypeError("fetch failed");
    sent.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    });
    return new Response(
      JSON.stringify(
        status === 200
          ? { id: "e1" }
          : { name: "validation_error", message: "nope" },
      ),
      { status },
    );
  }) as unknown as typeof globalThis.fetch;
  return { sent, fetch };
}

const config = (
  fetch: typeof globalThis.fetch,
  dailyMax = 90,
): WelcomeConfig => ({
  apiKey: "re_test",
  from: DEFAULT_FROM,
  replyTo: "hello@example.com",
  site: SITE,
  dailyMax,
  fetch,
});
const newUser = (
  uid = "u1",
  extra: Partial<WelcomeClaims> = {},
): WelcomeClaims => ({
  uid,
  email: `${uid}@example.com`,
  emailVerified: true,
  name: "Ada Lovelace",
  authTimeMs: NOW - 5_000,
  ...extra,
});

function setup(
  options: {
    status?: number | "throw";
    dailyMax?: number;
    configured?: boolean;
  } = {},
) {
  const store = new WelcomeEmailStore(d1());
  const resend = fakeResend(options.status);
  const logs: string[] = [];
  const deps = {
    store,
    config:
      options.configured === false
        ? undefined
        : config(resend.fetch, options.dailyMax),
    now: () => NOW,
    log: (l: string) => logs.push(l),
  };
  return {
    store,
    resend,
    logs,
    send: (claims: WelcomeClaims) => sendWelcome(deps, claims),
  };
}

describe("welcome email: once only", () => {
  it("sends once to a new verified account, with text, HTML, reply-to and an idempotency key", async () => {
    const { send, resend, store } = setup();
    expect(await send(newUser())).toEqual({ status: "sent" });
    expect(resend.sent).toHaveLength(1);
    const [mail] = resend.sent;
    expect(mail!.url).toBe("https://api.resend.com/emails");
    expect(mail!.headers.Authorization).toBe("Bearer re_test");
    expect(mail!.headers["Idempotency-Key"]).toBe("welcome-u1");
    expect(mail!.body).toMatchObject({
      from: DEFAULT_FROM,
      to: ["u1@example.com"],
      reply_to: "hello@example.com",
      subject: "Welcome to Practice Lab",
    });
    expect(String(mail!.body.text)).toContain("Hi Ada,");
    expect(String(mail!.body.html)).toContain(`${SITE}/new`);
    expect(await store.stats(NOW)).toMatchObject({
      sent: 1,
      failed: 0,
      skipped: 0,
      sentToday: 1,
      lastSentAt: NOW,
    });
  });

  it("never sends twice: a retry, a second device or a later sign-in", async () => {
    const { send, resend } = setup();
    await send(newUser());
    expect(await send(newUser())).toEqual({
      status: "skipped",
      reason: "already",
    });
    expect(await send(newUser("u1", { authTimeMs: NOW }))).toEqual({
      status: "skipped",
      reason: "already",
    });
    expect(resend.sent).toHaveLength(1);
  });

  it("sends once when two requests arrive at the same moment", async () => {
    const { send, resend } = setup();
    const outcomes = await Promise.all([
      send(newUser()),
      send(newUser()),
      send(newUser()),
    ]);
    expect(outcomes.filter((o) => o.status === "sent")).toHaveLength(1);
    expect(resend.sent).toHaveLength(1);
  });
});

describe("welcome email: skip rules", () => {
  it("does nothing until the secrets are set, and records nothing", async () => {
    const { send, store, logs } = setup({ configured: false });
    expect(await send(newUser())).toEqual({
      status: "skipped",
      reason: "not_configured",
    });
    expect(await store.stats(NOW)).toMatchObject({
      sent: 0,
      failed: 0,
      skipped: 0,
    });
    expect(logs).toEqual(["welcome email skipped (not_configured)"]);
  });

  it("skips accounts without a verified email address", async () => {
    const { send, resend } = setup();
    expect(await send(newUser("a", { email: undefined }))).toEqual({
      status: "skipped",
      reason: "no_verified_email",
    });
    expect(await send(newUser("b", { emailVerified: false }))).toEqual({
      status: "skipped",
      reason: "no_verified_email",
    });
    expect(await send(newUser("c", { emailVerified: undefined }))).toEqual({
      status: "skipped",
      reason: "no_verified_email",
    });
    expect(resend.sent).toHaveLength(0);
  });

  it("skips a stale sign-in (an old account calling it later)", async () => {
    const { send, resend } = setup();
    expect(
      await send(newUser("a", { authTimeMs: NOW - FRESH_SIGN_IN_MS - 1 })),
    ).toEqual({ status: "skipped", reason: "not_fresh" });
    expect(await send(newUser("b", { authTimeMs: undefined }))).toEqual({
      status: "skipped",
      reason: "not_fresh",
    });
    expect(resend.sent).toHaveLength(0);
  });

  it("sends nothing while staff have it turned off, and sends again once it's back on", async () => {
    const { send, resend, store } = setup();
    await store.setEnabled(false, "staff1", NOW);
    expect(await send(newUser())).toEqual({
      status: "skipped",
      reason: "turned_off",
    });
    expect((await store.stats(NOW)).enabled).toBe(false);
    await store.setEnabled(true, "staff1", NOW);
    expect(await send(newUser())).toEqual({ status: "sent" });
    expect(resend.sent).toHaveLength(1);
  });

  it("stops at the daily limit and marks the account skipped, so it isn't sent later", async () => {
    const { send, resend, store } = setup({ dailyMax: 2 });
    await send(newUser("a"));
    await send(newUser("b"));
    expect(await send(newUser("c"))).toEqual({
      status: "skipped",
      reason: "daily_limit",
    });
    expect(await send(newUser("c"))).toEqual({
      status: "skipped",
      reason: "already",
    });
    expect(resend.sent).toHaveLength(2);
    expect(await store.stats(NOW)).toMatchObject({ sent: 2, skipped: 1 });
  });
});

describe("welcome email: failures", () => {
  it("records a refused send as failed, never retries it, and doesn't throw", async () => {
    const { send, resend, store, logs } = setup({ status: 422 });
    expect(await send(newUser())).toEqual({
      status: "failed",
      reason: "http_422: validation_error",
    });
    expect(await send(newUser())).toEqual({
      status: "skipped",
      reason: "already",
    });
    expect(resend.sent).toHaveLength(1);
    expect(await store.stats(NOW)).toMatchObject({ sent: 0, failed: 1 });
    expect(logs[0]).toBe("welcome email failed (http_422: validation_error)");
    // The log never carries the address.
    expect(logs.join("\n")).not.toContain("@example.com");
  });

  it("records a network error as failed", async () => {
    const { send, store } = setup({ status: "throw" });
    expect(await send(newUser())).toMatchObject({
      status: "failed",
      reason: "network: TypeError",
    });
    expect(await store.stats(NOW)).toMatchObject({ failed: 1 });
  });

  it("doesn't throw when the database fails", async () => {
    const broken = {
      prepare: () => {
        throw new Error("D1 down");
      },
      batch: async () => [],
    } as never;
    const outcome = await sendWelcome(
      {
        store: new WelcomeEmailStore(broken),
        config: config(fakeResend().fetch),
        now: () => NOW,
        log: () => {},
      },
      newUser(),
    );
    expect(outcome).toEqual({ status: "failed", reason: "error: D1 down" });
  });
});

describe("welcome email: content and settings", () => {
  it("has a plain-text and an HTML version with the links, the site and the one-time note", () => {
    const { text, html } = welcomeMessage(SITE, "Ada Lovelace");
    for (const part of [text, html]) {
      for (const path of ["/templates", "/community", "/new", "/privacy"])
        expect(part).toContain(`${SITE}${path}`);
      expect(part).toContain("2 free AI builds");
      expect(part).toContain("one-time welcome email");
    }
    expect(text).toContain(SITE);
  });

  it("escapes the name in HTML and leaves out odd ones", () => {
    expect(firstName("Ada Lovelace")).toBe("Ada");
    expect(firstName("José")).toBe("José");
    expect(firstName("<script>")).toBeNull();
    expect(firstName("http://spam.example")).toBeNull();
    expect(firstName(undefined)).toBeNull();
    expect(welcomeMessage(SITE, "<b>x</b>").html).not.toContain("<b>x</b>");
    expect(welcomeMessage(SITE, undefined).text.startsWith("Hi,")).toBe(true);
  });

  it("needs both secrets; the from address and daily limit have defaults", () => {
    const store = new WelcomeEmailStore(d1());
    expect(welcomeConfig({}, store, SITE).config).toBeUndefined();
    expect(
      welcomeConfig({ RESEND_API_KEY: "re_x" }, store, SITE).config,
    ).toBeUndefined();
    expect(
      welcomeConfig(
        { RESEND_API_KEY: "re_x", WELCOME_REPLY_TO: "not an address" },
        store,
        SITE,
      ).config,
    ).toBeUndefined();
    const set = welcomeConfig(
      { RESEND_API_KEY: "re_x", WELCOME_REPLY_TO: "hi@example.com" },
      store,
      `${SITE}/`,
    );
    expect(set.config).toMatchObject({
      from: DEFAULT_FROM,
      replyTo: "hi@example.com",
      site: SITE,
      dailyMax: 90,
    });
    expect(
      welcomeConfig(
        {
          RESEND_API_KEY: "re_x",
          WELCOME_REPLY_TO: "hi@example.com",
          WELCOME_FROM: "PL <a@practicelabmusic.com>",
          WELCOME_DAILY_MAX: "10",
        },
        store,
        SITE,
      ).config,
    ).toMatchObject({ from: "PL <a@practicelabmusic.com>", dailyMax: 10 });
  });
});

describe("welcome email: Worker routes", () => {
  const APP = "https://practicelabmusic.com";
  function worker(
    options: {
      configured?: boolean;
      waitUntil?: (work: Promise<unknown>) => void;
    } = {},
  ) {
    const db = d1();
    const store = new WelcomeEmailStore(db);
    const resend = fakeResend();
    const app = createFreeApp({
      config: readConfig({
        FIREBASE_PROJECT_ID: "p",
        APP_ORIGINS: APP,
        LAUNCH_ENDS: "2026-12-31",
      }),
      store: new FreeStore(db),
      verify: async (token) =>
        token.startsWith("good-")
          ? {
              uid: token.slice(5),
              email: `${token.slice(5)}@example.com`,
              emailVerified: true,
              authTimeMs: NOW,
            }
          : null,
      chat: {
        complete: async () => {
          throw new Error("no AI here");
        },
      },
      sources: { reference: "", conventions: "", templates: [] },
      staff: ["boss"],
      welcome: {
        store,
        dailyMax: 90,
        ...(options.configured === false
          ? {}
          : { config: config(resend.fetch) }),
      },
      ...(options.waitUntil ? { waitUntil: options.waitUntil } : {}),
      now: () => new Date(NOW),
    });
    const request = (path: string, user: string, body?: unknown) =>
      app.request(path, {
        method: "POST",
        headers: {
          Origin: APP,
          Authorization: `Bearer good-${user}`,
          "Content-Type": "application/json",
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    return { app, resend, request };
  }

  it("POST /free/welcome sends once per account", async () => {
    const { request, resend } = worker();
    expect(await (await request("/free/welcome", "u1")).json()).toEqual({
      status: "sent",
    });
    expect(await (await request("/free/welcome", "u1")).json()).toEqual({
      status: "skipped",
      reason: "already",
    });
    expect(resend.sent).toHaveLength(1);
  });

  it("POST /free/welcome finishes its one send though the page closed", async () => {
    const kept: Promise<unknown>[] = [];
    const { request, resend } = worker({
      waitUntil: (work) => void kept.push(work),
    });
    const answer = request("/free/welcome", "u1");
    await vi.waitFor(() => expect(kept).toHaveLength(1));
    await kept[0];
    expect(resend.sent).toHaveLength(1);
    await answer;
  });

  it("POST /free/welcome needs a signed-in account and does nothing unconfigured", async () => {
    const { app } = worker();
    const signedOut = await app.request("/free/welcome", {
      method: "POST",
      headers: { Origin: APP },
    });
    expect(signedOut.status).toBe(401);
    const unset = worker({ configured: false });
    expect(await (await unset.request("/free/welcome", "u1")).json()).toEqual({
      status: "skipped",
      reason: "not_configured",
    });
  });

  it("staff turn it off and see the counts in the overview", async () => {
    const { app, request, resend } = worker();
    expect(
      (await request("/free/admin/welcome-email", "u1", { enabled: false }))
        .status,
    ).toBe(403);
    expect(
      (await request("/free/admin/welcome-email", "boss", { enabled: "no" }))
        .status,
    ).toBe(400);
    expect(
      await (
        await request("/free/admin/welcome-email", "boss", { enabled: false })
      ).json(),
    ).toEqual({ enabled: false });
    expect(await (await request("/free/welcome", "u2")).json()).toEqual({
      status: "skipped",
      reason: "turned_off",
    });
    await request("/free/admin/welcome-email", "boss", { enabled: true });
    await request("/free/welcome", "u3");
    expect(resend.sent).toHaveLength(1);
    const overview = (await (
      await app.request("/free/admin/overview", {
        headers: { Origin: APP, Authorization: "Bearer good-boss" },
      })
    ).json()) as { welcomeEmail: unknown };
    expect(overview.welcomeEmail).toMatchObject({
      configured: true,
      enabled: true,
      sent: 1,
      failed: 0,
      dailyMax: 90,
    });
  });
});
