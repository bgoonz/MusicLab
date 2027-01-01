import { readFileSync } from "node:fs";
import { NotesUses, notesId, notesKey, type NotesLimits } from "./notes";
import { stemsToken, untilNextDay } from "./stems";
import { describe, expect, it } from "vitest";
import type { FreeOffer } from "@practice-lab/protocol";
import { readConfig } from "../config";
import { CreditLedger } from "../credits/ledger";
import { d1 } from "../test-d1";
import { APP, setup } from "../test-app";

const toml = readFileSync(
  new URL("../../wrangler.toml", import.meta.url),
  "utf8",
);

describe("Song Studio notes: MuScriptor free for everyone up to the month's budget", () => {
  // Bryan, 20 December 2026: free, signed in or not, until the month's budget is spent; then the usual way.
  const DEVICE = "device-0123456789abcdef";
  const nonceOf = (token: string) =>
    JSON.parse(atob(token.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/")))
      .nonce as string;
  function notes(limits: Partial<NotesLimits> = {}) {
    const t = setup({ notes: limits });
    const call = (
      path: string,
      init: { user?: string; body?: unknown; ip?: string } = {},
    ) =>
      t.app.request(path, {
        method: "POST",
        headers: {
          Origin: APP,
          "Content-Type": "application/json",
          ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
          "CF-Connecting-IP": init.ip ?? "203.0.113.7",
        },
        body: JSON.stringify(init.body ?? {}),
      });
    const ticket = async (init: Parameters<typeof call>[1] = {}) => {
      const response = await call("/free/notes/ticket", init);
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
      };
    };
    const status = async (init: Parameters<typeof call>[1] = {}) =>
      (await (await call("/free/notes/status", init)).json()) as Record<
        string,
        unknown
      >;
    const report = async (body: object, key?: string) => {
      const text = JSON.stringify(body);
      const sign = async (secret: string, message: string) => {
        const k = await crypto.subtle.importKey(
          "raw",
          new TextEncoder().encode(secret),
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"],
        );
        return [
          ...new Uint8Array(
            await crypto.subtle.sign(
              "HMAC",
              k,
              new TextEncoder().encode(message),
            ),
          ),
        ]
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      };
      return t.app.request("/notes/settle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Notes-Signature": await sign(
            key ?? (await notesKey("stems-secret")),
            text,
          ),
        },
        body: text,
      });
    };
    return { ...t, call, ticket, status, report };
  }

  it("says the service takes a separated song's six parts only when it is switched on", async () => {
    const offer = async (options: Parameters<typeof setup>[0]) =>
      (
        (await (
          await setup(options).app.request("/free/offer")
        ).json()) as FreeOffer
      ).notes;
    expect(await offer({ notes: {} })).toEqual({ perDay: 3 });
    expect(await offer({ notes: {}, notesParts: true })).toEqual({
      perDay: 3,
      parts: true,
    });
    const on = (value?: string) =>
      readConfig({ FIREBASE_PROJECT_ID: "p", NOTES_PARTS: value }).notesParts;
    expect([on(), on("0"), on("1")]).toEqual([false, false, true]);
  });

  it("counts fewer songs in the same budget once each part has its own model", () => {
    const songs = (parts?: string, cost?: string) => {
      const { notes } = readConfig({
        FIREBASE_PROJECT_ID: "p",
        NOTES_MONTHLY_MAX: "2000",
        NOTES_DAILY_MAX: "200",
        NOTES_PARTS: parts,
        NOTES_PARTS_COST: cost,
      });
      return [notes.monthly, notes.daily, notes.perDay, notes.networkDaily];
    };
    expect(songs()).toEqual([2000, 200, 4, 8]);
    // A person's and a network's are whole songs either way.
    expect(songs("1")).toEqual([166, 16, 4, 8]);
    expect(songs("1", "3")).toEqual([666, 66, 4, 8]);
    // It can only make the budget smaller.
    expect(songs("1", "0.5")).toEqual([2000, 200, 4, 8]);
  });

  it("is not offered until the service is set up, and says so in the public offer once it is", async () => {
    const off = setup();
    expect(
      (await off.request("/free/notes/ticket", { body: { device: DEVICE } }))
        .status,
    ).toBe(404);
    expect(
      (
        (await (await off.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toBeUndefined();
    const t = notes();
    expect(
      (
        (await (await t.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toEqual({
      perDay: 3,
    });
    // A budget of 0 turns it off.
    const zero = notes({ monthly: 0 });
    expect(
      (
        (await (await zero.app.request("/free/offer")).json()) as Record<
          string,
          unknown
        >
      ).notes,
    ).toBeUndefined();
  });

  it("gives a ticket signed out and signed in, under its own key: not the separation service's", async () => {
    const t = notes();
    expect(await t.status({ body: { device: DEVICE } })).toEqual({
      offered: true,
    });
    const visitor = await t.ticket({ body: { device: DEVICE } });
    expect(visitor.status).toBe(200);
    expect(visitor.json.url).toBe("https://notes.example/transcribe");
    const account = await t.ticket({ user: "ann" });
    expect(account.status).toBe(200);
    // Signed with the notes key: a separation ticket made with the raw secret would differ.
    const nonce = nonceOf(String(account.json.token));
    const asStems = await stemsToken("stems-secret", t.now(), nonce);
    expect(String(account.json.token).split(".")[0]).toBe(
      asStems.token.split(".")[0],
    );
    expect(String(account.json.token)).not.toBe(asStems.token);
    const asNotes = await stemsToken(
      await notesKey("stems-secret"),
      t.now(),
      nonce,
    );
    expect(String(account.json.token)).toBe(asNotes.token);
  });

  it("stops one browser after its songs for the day, and one network too", async () => {
    const t = notes();
    for (let i = 0; i < 3; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    const fourth = await t.ticket({ body: { device: DEVICE } });
    expect(fourth.status).toBe(429);
    expect(fourth.json.code).toBe("notes_daily");
    expect(String(fourth.json.error)).toContain("3 songs a day");
    expect(await t.status({ body: { device: DEVICE } })).toMatchObject({
      offered: false,
      code: "notes_daily",
    });
    // Another browser on the same network: two more, then the network's brake.
    const other = "device-fedcba9876543210";
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ body: { device: other } })).status).toBe(200);
    expect((await t.ticket({ body: { device: other } })).json.code).toBe(
      "notes_network",
    );
    // A browser elsewhere is untouched; an account is counted by itself.
    expect(
      (await t.ticket({ body: { device: other }, ip: "198.51.100.9" })).status,
    ).toBe(200);
    expect((await t.ticket({ user: "ann" })).status).toBe(200);
  });

  it("stops everyone once the month's budget or the day's is spent", async () => {
    const t = notes({ monthly: 4, perDay: 10, networkDaily: 10 });
    for (let i = 0; i < 4; i++)
      expect((await t.ticket({ user: `u${i}` })).status).toBe(200);
    const over = await t.ticket({ user: "zed" });
    expect(over.json.code).toBe("notes_monthly");
    expect(await t.status({ body: { device: DEVICE } })).toMatchObject({
      offered: false,
      code: "notes_monthly",
    });
    const day = notes({ daily: 2 });
    for (let i = 0; i < 2; i++)
      expect((await day.ticket({ user: `u${i}` })).status).toBe(200);
    expect((await day.ticket({ user: "zed" })).json.code).toBe(
      "notes_daily_all",
    );
  });

  it("lets one person have four songs a day and one signed-out network eight, and says so plainly", async () => {
    const { NOTES_PER_DAY, NOTES_NETWORK_DAILY } = Object.fromEntries(
      [...toml.matchAll(/^(NOTES_\w+) = "(\d+)"/gm)].map((m) => [m[1], +m[2]!]),
    );
    expect([NOTES_PER_DAY, NOTES_NETWORK_DAILY]).toEqual([4, 8]);
    const t = notes({
      perDay: NOTES_PER_DAY!,
      networkDaily: NOTES_NETWORK_DAILY!,
    });
    for (let i = 0; i < 4; i++)
      expect((await t.ticket({ user: "ann" })).status).toBe(200);
    expect((await t.ticket({ user: "ann" })).json).toMatchObject({
      code: "notes_daily",
      error:
        "Each instrument can be written apart for 4 songs a day. Try again later.",
    });
    const visitor = (n: number) => ({
      body: { device: `device-${n}${"0".repeat(15)}` },
    });
    for (let i = 0; i < 8; i++)
      expect((await t.ticket(visitor(i % 2))).status).toBe(200);
    expect((await t.ticket(visitor(2))).json.code).toBe("notes_network");
  });

  it("writes a piano alone on a ticket of its own, counted as its share of a song", async () => {
    // Bryan, 31 December 2026: Dettato for a piano playing alone, on its own.
    const claims = (token: unknown) =>
      JSON.parse(
        atob(
          String(token).split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/"),
        ),
      ) as Record<string, unknown>;
    const offer = async (t: ReturnType<typeof notes>) =>
      ((await (await t.app.request("/free/offer")).json()) as FreeOffer).notes;
    const off = notes();
    expect(await offer(off)).toEqual({ perDay: 3 });
    const none = await off.ticket({ user: "ann", body: { piano: true } });
    expect([none.status, none.json.code]).toEqual([404, "unavailable"]);

    const piano = 3 / 11;
    const t = notes({
      monthly: 2,
      daily: 2,
      perDay: 50,
      piano,
      takesPiano: true,
    });
    expect(await offer(t)).toEqual({ perDay: 50, piano: true });
    const got = await t.ticket({ user: "ann", body: { piano: true } });
    expect(got.status).toBe(200);
    // The service starts nothing but a piano with it; its row says what it was.
    expect(claims(got.json.token)).toMatchObject({
      use: "piano",
      nonce: got.json.song,
    });
    expect(String(got.json.song)).toMatch(/^piano-/);
    expect(
      claims((await t.ticket({ user: "ann" })).json.token),
    ).not.toHaveProperty("use");
    // One song and a piano: a second song no longer fits, two more pianos do.
    expect((await t.ticket({ user: "bob" })).json.code).toBe("notes_monthly");
    for (let i = 0; i < 2; i++)
      expect(
        (await t.ticket({ user: "bob", body: { piano: true } })).status,
      ).toBe(200);
    const full = await t.ticket({ user: "bob", body: { piano: true } });
    expect(full.json).toMatchObject({
      code: "notes_monthly",
      error:
        "Writing a piano more accurately is used up for everyone this month.",
    });
    // Eleven pianos are three songs, to the last one.
    const even = notes({
      monthly: 3,
      daily: 3,
      perDay: 50,
      piano,
      takesPiano: true,
    });
    for (let i = 0; i < 11; i++)
      expect(
        (await even.ticket({ user: "ann", body: { piano: true } })).status,
      ).toBe(200);
    expect(
      (await even.ticket({ user: "ann", body: { piano: true } })).status,
    ).toBe(429);
    // A person's own day counts it as any song.
    const day = notes({ perDay: 1, piano, takesPiano: true });
    expect(
      (await day.ticket({ user: "ann", body: { piano: true } })).status,
    ).toBe(200);
    expect((await day.ticket({ user: "ann" })).json.code).toBe("notes_daily");
    expect(
      (await day.ticket({ user: "ann", body: { piano: true } })).json.error,
    ).toContain("The notes service writes");

    // Switched off, those already written keep their share: they don't use up everyone's month as whole songs.
    const month = { monthly: 2, daily: 2, perDay: 50, networkDaily: 50, piano };
    const uses = new NotesUses(d1());
    const ann = { uid: "ann" };
    for (const id of ["1", "2", "3"])
      expect(
        await uses.take(
          notesId("piano", id),
          ann,
          1,
          { ...month, takesPiano: true },
          "piano",
        ),
      ).toBe("ok");
    expect(
      await uses.take("4", ann, 2, { ...month, takesPiano: false }),
    ).toBe("ok");
    expect(await uses.refusal(ann, 3, { ...month, takesPiano: false })).toBe(
      "notes_monthly",
    );

    const set = (env: Record<string, string>) => {
      const { piano, takesPiano } = readConfig({
        FIREBASE_PROJECT_ID: "p",
        ...env,
      }).notes;
      return [takesPiano, Number(piano!.toFixed(4))];
    };
    expect(set({ NOTES_PARTS: "1" })).toEqual([false, 0.25]);
    expect(set({ NOTES_PARTS: "1", NOTES_PIANO: "0" })).toEqual([
      false,
      0.25,
    ]);
    expect(set({ NOTES_PARTS: "1", NOTES_PIANO: "1" })).toEqual([true, 0.25]);
    expect(set({ NOTES_PIANO: "1" })).toEqual([true, 3]);
  });

  it("gives a song that brought no notes back to the person, not to the month, and not without end", async () => {
    const t = notes({ monthly: 8, networkDaily: 10 });
    const fail = async (nonce: string) =>
      t.report({ nonce, ok: false, at: Math.floor(t.now() / 1000) });
    const ask = () => t.ticket({ body: { device: DEVICE } });
    for (let i = 0; i < 3; i++) await fail(String((await ask()).json.song));
    expect(await t.status({ body: { device: DEVICE } })).toEqual({
      offered: true,
    });
    for (let i = 0; i < 3; i++) expect((await ask()).status).toBe(200);
    // Three that count now; and six in all is the most, whatever fails.
    const seventh = await ask();
    expect(seventh.json.code).toBe("notes_daily");
    expect(await t.status({ body: { device: DEVICE } })).toMatchObject({
      code: "notes_daily",
    });
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ user: `u${i}` })).status).toBe(200);
    expect((await t.ticket({ user: "zed" })).json.code).toBe("notes_monthly");
  });

  it("stops a person whose songs all fail at twice their songs for the day", async () => {
    const t = notes({ monthly: 50, networkDaily: 50 });
    for (let i = 0; i < 6; i++) {
      const got = await t.ticket({ user: "ann" });
      expect(got.status).toBe(200);
      await t.report({
        nonce: got.json.song,
        ok: false,
        at: Math.floor(t.now() / 1000),
      });
    }
    expect((await t.ticket({ user: "ann" })).json.code).toBe("notes_daily");
    expect(await t.status({ user: "ann" })).toMatchObject({
      code: "notes_daily",
    });
  });

  it("lets only the one who asked fetch a song's notes again, without counting a song", async () => {
    const t = notes();
    const claims = (token: unknown) =>
      JSON.parse(
        atob(
          String(token).split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/"),
        ),
      ) as Record<string, unknown>;
    const again = async (init: {
      user?: string;
      ip?: string;
      body: Record<string, unknown>;
    }) => {
      const response = await t.call("/free/notes/again", init);
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
      };
    };
    const { song, token } = (await t.ticket({ body: { device: DEVICE } })).json;
    expect(claims(token).nonce).toBe(song);
    expect(claims(token)).not.toHaveProperty("use");
    // As often as it asks, from another network too (a phone that left the house): the same song, a ticket of its own.
    for (const ip of ["203.0.113.7", "198.51.100.9", "198.51.100.9"]) {
      const got = await again({ ip, body: { device: DEVICE, song } });
      expect(got.status).toBe(200);
      expect(got.json.url).toBe("https://notes.example/transcribe");
      expect(got.json).not.toHaveProperty("song");
      expect(claims(got.json.token)).toEqual({
        v: 1,
        exp: Math.floor(t.now() / 1000) + 900,
        nonce: song,
        use: "again",
      });
    }
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    // Another browser, an account, a song nobody asked for, and none at all.
    const gone = { status: 404, json: { code: "notes_gone" } };
    expect(
      await again({ body: { device: "device-fedcba9876543210", song } }),
    ).toMatchObject(gone);
    expect(
      await again({ user: "ann", body: { device: DEVICE, song } }),
    ).toMatchObject(gone);
    expect(
      await again({ body: { device: DEVICE, song: "nobody-at-all" } }),
    ).toMatchObject(gone);
    expect(await again({ body: { device: DEVICE } })).toMatchObject(gone);
    expect((await again({ body: { song } })).status).toBe(400);
    const hers = (await t.ticket({ user: "ann" })).json.song;
    expect((await again({ user: "ann", body: { song: hers } })).status).toBe(
      200,
    );
    expect(await again({ user: "bob", body: { song: hers } })).toMatchObject(
      gone,
    );
    // Half an hour after its ticket the service can't have them any more.
    t.setClock(new Date(t.now() + 29 * 60_000));
    expect((await again({ user: "ann", body: { song: hers } })).status).toBe(
      200,
    );
    t.setClock(new Date(t.now() + 2 * 60_000));
    expect(await again({ user: "ann", body: { song: hers } })).toMatchObject(
      gone,
    );
  });

  it("makes the same ticket key as the service (services/transcription/test_ticket.py)", async () => {
    expect(await notesKey("stems-secret")).toBe(
      "c0b78a26d33d40fda90cbe3f9334568b2fb75ad6ed471c5437f2b31e4660115b",
    );
  });

  it("takes the service's signed report once, and refuses one signed with the separation key", async () => {
    const t = notes();
    const got = await t.ticket({ user: "ann" });
    const nonce = nonceOf(String(got.json.token));
    const at = Math.floor(t.now() / 1000);
    expect(
      (await t.report({ nonce, ok: true, at }, "stems-secret")).status,
    ).toBe(401);
    expect((await t.report({ nonce, ok: true, at })).status).toBe(200);
    expect(
      (await t.report({ nonce: "nobody-at-all", ok: true, at })).status,
    ).toBe(404);
    expect((await t.report({ nonce, ok: true, at: at - 3600 })).status).toBe(
      400,
    );
  });
});

describe("Song Studio stems: free a day at a time, no credits", () => {
  const DEVICE = "device-0123456789abcdef";
  const signedReport = async (body: object, secret = "stems-secret") => {
    const text = JSON.stringify(body);
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const mac = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)),
    );
    return {
      text,
      signature: [...mac].map((b) => b.toString(16).padStart(2, "0")).join(""),
    };
  };
  const nonceOf = (token: string) =>
    JSON.parse(atob(token.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/")))
      .nonce as string;

  function stems(options: Parameters<typeof setup>[0] = {}) {
    const t = setup({ stems: {}, ...options });
    const call = (
      path: string,
      init: { user?: string; body?: unknown; ip?: string; token?: string } = {},
    ) =>
      t.app.request(path, {
        method: "POST",
        headers: {
          Origin: APP,
          "Content-Type": "application/json",
          ...(init.user ? { Authorization: `Bearer good-${init.user}` } : {}),
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
          "CF-Connecting-IP": init.ip ?? "203.0.113.7",
        },
        body: JSON.stringify(init.body ?? {}),
      });
    const ticket = async (
      init: Parameters<typeof call>[1] = {},
    ): Promise<{ status: number; json: Record<string, unknown> }> => {
      const response = await call("/free/stems/ticket", init);
      return {
        status: response.status,
        json: (await response.json()) as Record<string, unknown>,
      };
    };
    const quote = async (init: Parameters<typeof call>[1] = {}) =>
      (await (await call("/free/stems/status", init)).json()) as Record<
        string,
        unknown
      >;
    const report = async (nonce: string, ok: boolean, at?: number) => {
      const { text, signature } = await signedReport({
        nonce,
        ok,
        at: at ?? Math.floor(t.now() / 1000),
      });
      return t.app.request("/stems/settle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Stems-Signature": signature,
        },
        body: text,
      });
    };
    return { ...t, call, ticket, quote, report };
  }

  it("is not there until the service is set up", async () => {
    const { request } = setup();
    const response = await request("/free/stems/ticket", {
      user: "ann",
      body: {},
    });
    expect(response.status).toBe(404);
  });

  it("gives a signed ticket that names nobody", async () => {
    const t = stems();
    const first = await t.ticket({ user: "ann" });
    expect(first.status).toBe(200);
    expect(first.json.url).toBe("https://stems.example/separate");
    expect(first.json.pay).toBe("free");
    const [body, mac] = String(first.json.token).split(".");
    expect(mac).toMatch(/^[\w-]{43}$/);
    const claims = JSON.parse(
      atob(body!.replace(/-/g, "+").replace(/_/g, "/")),
    );
    expect(Object.keys(claims).sort()).toEqual(["exp", "nonce", "v"]);
    expect(claims.exp).toBe(first.json.expires);
  });

  it("counts an IPv6 visitor by the /56 their address is in", async () => {
    const t = stems({ stems: { visitorDaily: 1 } });
    expect(
      (
        await t.ticket({
          body: { device: "device-v6-one-0000001" },
          ip: "2001:db8:1:2::1",
        })
      ).status,
    ).toBe(200);
    const sameNet = await t.ticket({
      body: { device: "device-v6-two-0000002" },
      ip: "2001:0db8:0001:0002:ffff::9",
    });
    expect(sameNet.json.code).toBe("stems_sign_in");
    // Another /64 in the same /56 is the same home.
    const nextBlock = await t.ticket({
      body: { device: "device-v6-three-000003" },
      ip: "2001:db8:1:ff::5",
    });
    expect(nextBlock.json.code).toBe("stems_sign_in");
    // The next /56 is someone else.
    expect(
      (
        await t.ticket({
          body: { device: "device-v6-four-0000004" },
          ip: "2001:db8:1:100::5",
        })
      ).status,
    ).toBe(200);
  });

  it("refuses a visitor without a browser id, a bad sign-in, and another site", async () => {
    const t = stems();
    expect((await t.ticket({ body: {} })).json.code).toBe("stems_device");
    expect((await t.ticket({ body: { device: "short" } })).json.code).toBe(
      "stems_device",
    );
    // A token that fails is refused, not taken as a visitor.
    expect(
      (await t.ticket({ token: "forged", body: { device: DEVICE } })).status,
    ).toBe(401);
    const elsewhere = await t.app.request("/free/stems/ticket", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ device: DEVICE }),
    });
    expect(elsewhere.status).toBe(403);
  });

  it("needs App Check for a ticket when it is on, signed out too", async () => {
    const t = stems({
      config: {
        billing: {
          ...readConfig({
            FIREBASE_PROJECT_ID: "p",
            APP_ORIGINS: APP,
          }).billing,
          appCheck: true,
        },
      },
    });
    const response = await t.ticket({ body: { device: DEVICE } });
    expect(response.status).toBe(403);
    expect(response.json.code).toBe("app_check");
  });

  it("checks the service's signature the way the service makes it (services/stems/test_ticket.py)", async () => {
    const { reportSignatureOk } = await import("./stems");
    expect(
      await reportSignatureOk(
        "stems-secret",
        '{"nonce":"n-1","ok":true,"at":1000}',
        "c1e40453be074279e7b1457c03ca2d52356749065145bf96898d9b46ec7346b0",
      ),
    ).toBe(true);
  });

  it("gives a browser 2 free songs a day signed out, then asks it to sign in or come back when the day is over", async () => {
    const t = stems();
    expect(await t.quote({ body: { device: DEVICE } })).toEqual({
      pay: "free",
      left: 2,
      of: 2,
      signedIn: false,
    });
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    const third = await t.ticket({ body: { device: DEVICE } });
    expect(third.status).toBe(429);
    expect(third.json.code).toBe("stems_sign_in");
    expect(third.json.error).toBe(
      "You've used today's 2 free separations without an account. Sign in for 10 a day, or try again in 12 hours.",
    );
    expect(third.json.error).not.toMatch(/credit|cent|\$/);
    // Clearing the browser's storage (a new id) on the same network doesn't start over…
    const cleared = await t.ticket({
      body: { device: "device-another-browser-1" },
    });
    expect(cleared.json.code).toBe("stems_sign_in");
    // …nor the same browser on another network (a VPN).
    const sameBrowser = await t.ticket({
      body: { device: DEVICE },
      ip: "198.51.100.9",
    });
    expect(sameBrowser.json.code).toBe("stems_sign_in");
    // Someone else, elsewhere, has theirs.
    expect(
      (
        await t.ticket({
          body: { device: "device-someone-else-12" },
          ip: "198.51.100.10",
        })
      ).status,
    ).toBe(200);
  });

  it("starts each count again at midnight UTC, not 24 hours after the first song", async () => {
    const t = stems({ now: new Date("2026-12-05T23:50:00Z") });
    for (let i = 0; i < 2; i++)
      expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    for (let i = 0; i < 10; i++)
      expect((await t.ticket({ user: "ann" })).status).toBe(200);
    expect((await t.ticket({ body: { device: DEVICE } })).json.code).toBe(
      "stems_sign_in",
    );
    expect((await t.ticket({ user: "ann" })).json.code).toBe("stems_daily");
    t.setClock(new Date("2026-12-06T00:05:00Z"));
    expect(await t.quote({ body: { device: DEVICE } })).toMatchObject({
      pay: "free",
      left: 2,
    });
    expect(await t.quote({ user: "ann" })).toMatchObject({
      pay: "free",
      left: 10,
    });
  });

  it("gives an account 10 free songs a day, and never charges credit", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 1_000_000,
      now: 1,
    });
    const t = stems({ ledger });
    expect(await t.quote({ user: "ann" })).toEqual({
      pay: "free",
      left: 10,
      of: 10,
      signedIn: true,
    });
    for (let i = 0; i < 10; i++) {
      // An app from before 21 December may still say it agreed to pay: it is free all the same.
      const one = await t.ticket({
        user: "ann",
        body: { expect: "credits", price: 50_000 },
      });
      expect(one.status).toBe(200);
      expect(one.json.pay).toBe("free");
      await t.report(nonceOf(String(one.json.token)), true);
    }
    const eleventh = await t.ticket({
      user: "ann",
      body: { expect: "credits", price: 50_000 },
    });
    expect(eleventh.status).toBe(429);
    expect(eleventh.json.code).toBe("stems_daily");
    expect(eleventh.json.error).toBe(
      "You've used today's 10 free separations; try again in 12 hours.",
    );
    expect(await t.quote({ user: "ann" })).toMatchObject({
      pay: "none",
      code: "stems_daily",
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 1_000_000,
      reservedMicro: 0,
      availableMicro: 1_000_000,
    });
    // Signing in after the signed-out songs gives the account's own 10.
    for (let i = 0; i < 2; i++) await t.ticket({ body: { device: DEVICE } });
    expect((await t.quote({ user: "bob" })).pay).toBe("free");
  });

  it("stops everyone at 50 songs a day together, signed in and out, and says when to try again", async () => {
    const t = stems({ stems: { allDaily: 3 } });
    expect((await t.ticket({ user: "ann" })).status).toBe(200);
    expect((await t.ticket({ body: { device: DEVICE } })).status).toBe(200);
    // A failed song still counts toward everyone's day: failing on purpose can't run the GPU.
    const failed = await t.ticket({ user: "bob" });
    await t.report(nonceOf(String(failed.json.token)), false);
    for (const asked of [
      await t.ticket({ user: "cy" }),
      await t.ticket({
        body: { device: "device-someone-else-12" },
        ip: "198.51.100.10",
      }),
    ]) {
      expect(asked.status).toBe(429);
      expect(asked.json.code).toBe("stems_all");
      expect(asked.json.error).toBe(
        "Free separations are used up for today; try again in 12 hours.",
      );
    }
    expect(await t.quote({ user: "cy" })).toMatchObject({
      pay: "none",
      code: "stems_all",
    });
    t.setClock(new Date(t.now() + 13 * 60 * 60 * 1000));
    expect((await t.ticket({ user: "cy" })).status).toBe(200);
  });

  it("gives a song back on the service's report of a failure, and after 10 minutes unused", async () => {
    const t = stems({ stems: { accountDaily: 1 } });
    const first = await t.ticket({ user: "ann" });
    // While the song is at the service, it counts.
    expect((await t.quote({ user: "ann" })).pay).toBe("none");
    await t.report(nonceOf(String(first.json.token)), false);
    expect((await t.quote({ user: "ann" })).pay).toBe("free");
    const second = await t.ticket({ user: "ann" });
    await t.report(nonceOf(String(second.json.token)), true);
    expect((await t.quote({ user: "ann" })).pay).toBe("none");
    // A ticket never used comes back after 10 minutes, not before.
    const v = stems({ stems: { visitorDaily: 1 } });
    await v.ticket({ body: { device: DEVICE } });
    v.setClock(new Date(v.now() + 9 * 60 * 1000));
    expect((await v.quote({ body: { device: DEVICE } })).pay).toBe("none");
    v.setClock(new Date(v.now() + 2 * 60 * 1000));
    expect((await v.quote({ body: { device: DEVICE } })).pay).toBe("free");
  });

  it("stops one person taking tickets over and over, so everyone's day is left for the others", async () => {
    const t = stems({ now: new Date("2026-12-05T08:00:00Z") });
    /** Takes every ticket the account or browser is given, none of them used, coming back as each lot is given back. */
    const takeAll = async (who: Parameters<typeof t.ticket>[0]) => {
      let given = 0;
      for (let round = 0; round < 5; round++) {
        while ((await t.ticket(who)).status === 200) given++;
        t.setClock(new Date(t.now() + 11 * 60 * 1000));
      }
      return given;
    };
    expect(await takeAll({ user: "ann" })).toBe(20);
    const browser = { body: { device: DEVICE } };
    expect(await takeAll(browser)).toBe(4);
    for (const who of [
      { user: "ann" },
      browser,
      // The same browser on another network, and another browser on the same one.
      { ...browser, ip: "198.51.100.9" },
      { body: { device: "device-another-browser-1" } },
    ]) {
      const asked = await t.ticket(who);
      expect(asked.status).toBe(429);
      expect(asked.json).toEqual({
        code: "stems_tries",
        error:
          "Too many tries at separating a song today; try again in 15 hours.",
      });
      expect(await t.quote(who)).toMatchObject({
        pay: "none",
        code: "stems_tries",
      });
    }
    // Failed songs count the same, and the last tries say how many are left.
    for (let i = 0; i < 19; i++) {
      const { json } = await t.ticket({ user: "cy" });
      await t.report(nonceOf(String(json.token)), false);
    }
    expect(await t.quote({ user: "cy" })).toMatchObject({ left: 1, of: 10 });
    expect((await t.ticket({ user: "bob" })).status).toBe(200);
    t.setClock(new Date("2026-12-06T00:00:01Z"));
    expect((await t.ticket({ user: "ann" })).status).toBe(200);
  });

  it("refuses a report that isn't signed with the secret, or is old", async () => {
    const t = stems({ stems: { accountDaily: 1 } });
    const first = await t.ticket({ user: "ann" });
    const nonce = nonceOf(String(first.json.token));
    const { text } = await signedReport({
      nonce,
      ok: false,
      at: Math.floor(t.now() / 1000),
    });
    const forged = await signedReport(JSON.parse(text), "wrong-secret");
    const bad = await t.app.request("/stems/settle", {
      method: "POST",
      headers: { "X-Stems-Signature": forged.signature },
      body: text,
    });
    expect(bad.status).toBe(401);
    expect(
      (await t.report(nonce, false, Math.floor(t.now() / 1000) - 3600)).status,
    ).toBe(400);
    // The song is still taken: neither report counted.
    expect((await t.quote({ user: "ann" })).pay).toBe("none");
  });

  it("gives back the credit held for a song paid for before 21 December", async () => {
    const ledger = new CreditLedger(d1());
    await ledger.credit({
      uid: "ann",
      kind: "grant",
      amountMicro: 120_000,
      now: 1,
    });
    const t = stems({ ledger });
    await ledger.hold({
      id: "stems:old-paid-song",
      uid: "ann",
      amountMicro: 50_000,
      now: t.now(),
    });
    await t.db
      .prepare(
        "INSERT INTO stems_uses (id, kind, uid, created_at) VALUES (?, 'paid', ?, ?)",
      )
      .bind("old-paid-song", "ann", t.now())
      .run();
    expect(await (await t.report("old-paid-song", true)).json()).toEqual({
      settled: true,
    });
    expect(await ledger.balance("ann")).toEqual({
      balanceMicro: 120_000,
      reservedMicro: 0,
      availableMicro: 120_000,
    });
  });

  it("says the day's songs in the public offer, and no price", async () => {
    const t = stems();
    const offer = (await (await t.request("/free/offer")).json()) as FreeOffer;
    expect(offer.stems).toEqual({ perDay: 10, visitorPerDay: 2 });
  });
});

it("says how long until free separations come back, wherever the musician is", () => {
  const at = (time: string) => untilNextDay(Date.parse(`2026-12-30T${time}Z`));
  expect(at("00:00:00")).toBe("in 24 hours");
  expect(at("20:30:00")).toBe("in 4 hours");
  expect(at("23:40:00")).toBe("in an hour");
});
