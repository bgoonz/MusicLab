import {
  deviceOf,
  networkOf,
  reportSignatureOk,
  STEMS_HOLD_PREFIX,
  stemsHash,
  stemsToken,
  untilNextDay,
  type StemsLimits,
  type StemsQuote,
} from "../song-studio/stems";
import {
  notesHash,
  notesId,
  notesReportOk,
  notesAgainToken,
  notesToken,
  type NotesSong,
  type NotesWho,
} from "../song-studio/notes";
import type { Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { type Env, type AppContext, APP_CHECK_FAILED } from "../app-context";

/** Song Studio: tickets for stems and notes, and the services' reports (/stems/settle, /notes/settle). */

export function songStudioRoutes(app: Hono<Env>, ctx: AppContext) {
  const { deps, now, newId, appChecked } = ctx;

  // Song Studio stems (stems.ts): what the next song costs, a ticket to the separation service, and
  // the service's report. The song itself goes from the app straight to that service.
  const stemsWords = (limits: StemsLimits, code: string): string => {
    const again = `try again ${untilNextDay(now().getTime())}.`;
    switch (code) {
      case "stems_sign_in":
        return `You've used today's ${limits.visitorDaily} free separations without an account. Sign in for ${limits.accountDaily} a day, or ${again}`;
      case "stems_daily":
        return `You've used today's ${limits.accountDaily} free separations; ${again}`;
      case "stems_tries":
        return `Too many tries at separating a song today; ${again}`;
      case "stems_all":
        return `Free separations are used up for today; ${again}`;
      default:
        return "Separating isn't available right now.";
    }
  };
  const visitorKeys = async (
    c: Context<Env>,
    secret: string,
    device: string,
  ) => ({
    device: await stemsHash(secret, "device", device),
    network: await stemsHash(
      secret,
      "network",
      networkOf(c.req.header("cf-connecting-ip") ?? ""),
    ),
  });

  app.post(
    "/free/stems/status",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.stems)
        return c.json(
          { error: "Separating a song isn't set up yet.", code: "unavailable" },
          404,
        );
      const { secret, uses, limits } = deps.stems;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      const uid = c.get("uid");
      const at = now().getTime();
      let quote: StemsQuote;
      if (uid) quote = await uses.accountQuote(uid, at, limits);
      else {
        const device = deviceOf(input?.device);
        if (!device)
          return c.json(
            { error: "Reload the page and try again.", code: "stems_device" },
            400,
          );
        const keys = await visitorKeys(c, secret, device);
        quote = await uses.visitorQuote(keys.device, keys.network, at, limits);
      }
      if (quote.pay === "none")
        return c.json({ ...quote, error: stemsWords(limits, quote.code) });
      return c.json(quote);
    },
  );

  app.post(
    "/free/stems/ticket",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.stems)
        return c.json(
          { error: "Separating a song isn't set up yet.", code: "unavailable" },
          404,
        );
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      const { url, secret, uses, limits } = deps.stems;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      // An app from before 21 December may also send what it agreed to pay: nothing is charged now.
      const refuse = (code: string) =>
        c.json({ error: stemsWords(limits, code), code }, 429);
      const at = now().getTime();
      const nonce = newId();
      const ticket = async () =>
        c.json({ url, pay: "free", ...(await stemsToken(secret, at, nonce)) });
      const uid = c.get("uid");

      if (!uid) {
        const device = deviceOf(input?.device);
        if (!device)
          return c.json(
            { error: "Reload the page and try again.", code: "stems_device" },
            400,
          );
        const keys = await visitorKeys(c, secret, device);
        const took = await uses.takeVisitor(
          nonce,
          keys.device,
          keys.network,
          at,
          limits,
        );
        return took === "ok" ? ticket() : refuse(took);
      }
      const took = await uses.takeAccount(nonce, uid, at, limits);
      return took === "ok" ? ticket() : refuse(took);
    },
  );

  // The separation service's report on one ticket (services/stems/app.py), signed with the shared
  // secret. Not under /free: no account, no browser. A try comes back on "failed". Repeats change nothing.
  app.post("/stems/settle", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!deps.stems) return c.json({ error: "not set up" }, 404);
    const body = await c.req.text();
    const signature = c.req.header("x-stems-signature") ?? "";
    if (!(await reportSignatureOk(deps.stems.secret, body, signature)))
      return c.json({ error: "bad signature" }, 401);
    const input = (() => {
      try {
        return JSON.parse(body) as {
          nonce?: unknown;
          ok?: unknown;
          at?: unknown;
        };
      } catch {
        return null;
      }
    })();
    const at = now().getTime();
    if (
      !input ||
      typeof input.nonce !== "string" ||
      typeof input.ok !== "boolean" ||
      typeof input.at !== "number" ||
      Math.abs(at / 1000 - input.at) > 600
    )
      return c.json({ error: "bad report" }, 400);
    const row = await deps.stems.uses.report(input.nonce, input.ok);
    if (!row) return c.json({ error: "unknown ticket" }, 404);
    // A song paid for before 21 December 2026 still has its credit held: it goes back, since nothing is
    // charged now.
    if (row.kind === "paid" && deps.ledger)
      await deps.ledger.settle({
        id: `${STEMS_HOLD_PREFIX}${input.nonce}`,
        costMicro: 0,
        ok: false,
        now: at,
        late: true,
      });
    return c.json({ settled: row.first });
  });

  // Song Studio notes (notes.ts): whether the service writes the next song, a ticket to it, and its report.
  // Free for everyone, signed in or not, up to the month's budget; a refusal means the usual way, said plainly.
  const notesWords = (
    perDay: number,
    code: string,
    song: NotesSong = "song",
  ): string => {
    const what =
      song === "piano"
        ? "Writing a piano more accurately"
        : "Writing each instrument apart";
    switch (code) {
      case "notes_monthly":
        return `${what} is used up for everyone this month.`;
      case "notes_daily_all":
        return `${what} is used up for now. Try again later.`;
      case "notes_network":
        return `Your network has had as many songs written ${song === "piano" ? "by the notes service" : "apart"} as it can in 24 hours. Try again later, or sign in.`;
      case "notes_daily":
        if (song === "piano")
          return `The notes service writes ${perDay} songs a day for each person. Try again later.`;
        return `Each instrument can be written apart for ${perDay} songs a day. Try again later.`;
      default:
        return `${what} isn't available right now.`;
    }
  };
  /** Who asks for notes: the account, or this browser and its network (keyed hashes); null without either. */
  const notesWho = async (
    c: Context<Env>,
    secret: string,
    input: { device?: unknown } | null,
  ): Promise<NotesWho | null> => {
    const uid = c.get("uid");
    if (uid) return { uid };
    const device = deviceOf(input?.device);
    if (!device) return null;
    return {
      device: await notesHash(secret, "device", device),
      network: await notesHash(
        secret,
        "network",
        networkOf(c.req.header("cf-connecting-ip") ?? ""),
      ),
    };
  };

  app.post(
    "/free/notes/status",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.notes || deps.notes.limits.monthly <= 0)
        return c.json({ offered: false, code: "unavailable" }, 404);
      const { secret, uses, limits } = deps.notes;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
      } | null;
      const who = await notesWho(c, secret, input);
      if (!who)
        return c.json(
          { error: "Reload the page and try again.", code: "notes_device" },
          400,
        );
      const code = await uses.refusal(who, now().getTime(), limits);
      return code
        ? c.json({
            offered: false,
            code,
            error: notesWords(limits.perDay, code),
          })
        : c.json({ offered: true });
    },
  );

  app.post(
    "/free/notes/ticket",
    bodyLimit({ maxSize: 4 * 1024 }),
    async (c) => {
      c.header("Cache-Control", "no-store");
      if (!deps.notes || deps.notes.limits.monthly <= 0)
        return c.json(
          { error: notesWords(0, "unavailable"), code: "unavailable" },
          404,
        );
      if (!(await appChecked(c)))
        return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
      const { url, secret, uses, limits } = deps.notes;
      const input = (await c.req.json().catch(() => null)) as {
        device?: unknown;
        piano?: unknown;
      } | null;
      const song: NotesSong = input?.piano === true ? "piano" : "song";
      if (song === "piano" && !limits.takesPiano)
        return c.json(
          { error: notesWords(0, "unavailable", song), code: "unavailable" },
          404,
        );
      const who = await notesWho(c, secret, input);
      if (!who)
        return c.json(
          { error: "Reload the page and try again.", code: "notes_device" },
          400,
        );
      const at = now().getTime();
      const nonce = notesId(song, newId());
      const took = await uses.take(nonce, who, at, limits, song);
      if (took !== "ok")
        return c.json(
          { error: notesWords(limits.perDay, took, song), code: took },
          429,
        );
      // `song`: what the app names to fetch the same notes again.
      return c.json({
        url,
        song: nonce,
        ...(await notesToken(secret, at, nonce, song)),
      });
    },
  );

  // The notes of a song already asked for, again: for an app whose connection dropped before they arrived. The service
  // keeps them about 10 minutes. Only for the account or browser that asked; no song is counted and none is written.
  app.post("/free/notes/again", bodyLimit({ maxSize: 4 * 1024 }), async (c) => {
    c.header("Cache-Control", "no-store");
    if (!deps.notes)
      return c.json(
        { error: notesWords(0, "unavailable"), code: "unavailable" },
        404,
      );
    if (!(await appChecked(c)))
      return c.json({ error: APP_CHECK_FAILED, code: "app_check" }, 403);
    const { url, secret, uses } = deps.notes;
    const input = (await c.req.json().catch(() => null)) as {
      device?: unknown;
      song?: unknown;
    } | null;
    const who = await notesWho(c, secret, input);
    if (!who)
      return c.json(
        { error: "Reload the page and try again.", code: "notes_device" },
        400,
      );
    const at = now().getTime();
    if (
      typeof input?.song !== "string" ||
      !(await uses.asked(input.song, who, at))
    )
      return c.json(
        {
          error:
            "Those notes aren't there any more: they are kept for about 10 minutes.",
          code: "notes_gone",
        },
        404,
      );
    return c.json({
      url,
      ...(await notesAgainToken(secret, at, input.song)),
    });
  });

  // The transcription service's report on one ticket (services/transcription/app.py), signed with the notes key.
  // Not under /free: no account, no browser. Kept for the record; every ticket counts against the budget.
  app.post("/notes/settle", bodyLimit({ maxSize: 1024 }), async (c) => {
    if (!deps.notes) return c.json({ error: "not set up" }, 404);
    const body = await c.req.text();
    const signature = c.req.header("x-notes-signature") ?? "";
    if (!(await notesReportOk(deps.notes.secret, body, signature)))
      return c.json({ error: "bad signature" }, 401);
    const input = (() => {
      try {
        return JSON.parse(body) as {
          nonce?: unknown;
          ok?: unknown;
          at?: unknown;
        };
      } catch {
        return null;
      }
    })();
    if (
      !input ||
      typeof input.nonce !== "string" ||
      typeof input.ok !== "boolean" ||
      typeof input.at !== "number" ||
      Math.abs(now().getTime() / 1000 - input.at) > 600
    )
      return c.json({ error: "bad report" }, 400);
    if (!(await deps.notes.uses.report(input.nonce, input.ok)))
      return c.json({ error: "unknown ticket" }, 404);
    return c.json({ settled: true });
  });
}
