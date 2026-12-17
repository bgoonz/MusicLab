/**
 * Song Studio stems (docs/plans/song-studio.md). The Worker never sees the song: it hands out a
 * short-lived ticket, and the app posts the audio straight to the separation service, which checks
 * the ticket with the same secret (services/stems/app.py), keeps nothing, and reports back to
 * `POST /stems/settle` whether the song was separated.
 *
 * Who pays (Bryan, 17 December 2026): 5 free songs signed out (per browser, and per network over 30
 * days, inside a daily pool shared by every signed-out visitor), 10 more free with an account, then
 * credits at `priceMicro` a song. The Worker decides when it gives the ticket; only the service's
 * report gives a free try or the credit back, never the browser.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;
/** How long a ticket can start an upload. */
export const TICKET_SECONDS = 120;
/**
 * A ticket the service hasn't reported on counts as used for this long (an upload and a separation
 * take under 3 minutes). After it, a ticket never used, or one whose report was lost, is given back.
 */
export const PENDING_MS = 10 * 60 * 1000;
/** The ledger hold for a paid song: `stems:<nonce>`. */
export const STEMS_HOLD_PREFIX = "stems:";

export interface StemsLimits {
  /** Songs one account may start in 24 hours, free or paid, failed ones too: a brake on runaway use. */
  perDay: number;
  /** Free songs (signed out and account, failed ones too) for everyone in 30 days. Paid songs pay their way. */
  monthlyAll: number;
  /** Free songs for a browser signed out (and per network in 30 days). */
  visitorFree: number;
  /** Free songs for all signed-out visitors together in 24 hours, failed ones too: the most they cost a day. */
  visitorDaily: number;
  /** Free songs for an account, once. */
  accountFree: number;
  /** Credit a paid song takes, in millionths of a dollar. */
  priceMicro: number;
}

/** What separating the next song costs this person, before they send it. */
export type StemsQuote =
  | { pay: "free"; left: number; of: number; signedIn: boolean }
  | { pay: "credits"; priceMicro: number; poolEmpty: boolean }
  | {
      pay: "none";
      code: "stems_sign_in" | "stems_pool" | "stems_monthly" | "stems_daily";
    };

type D1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ meta: { changes: number } }>;
      first<T>(): Promise<T | null>;
    };
  };
};

/**
 * A song that uses up a free try: separated, or not reported yet and young enough to be running. The
 * bind parameter is the cut-off (now - PENDING_MS).
 */
const used = (cutoff: string) =>
  `(outcome = 'ok' OR (outcome IS NULL AND created_at > ${cutoff}))`;
/**
 * Every ticket given, whatever came of it: the daily brakes and the free pool count these. A song that
 * fails (or is dropped on purpose) over and over is still limited, and so is everything if the
 * service's reports ever stop arriving (an old service, the Worker's address changed, D1 down): only
 * the person's own free count (`used`) ever gives a try back. The cut-off is unused; it keeps the bind
 * numbers the same in every statement.
 */
const started = (cutoff: string) => `(${cutoff} IS NOT NULL)`;

/** The stems_uses table (migration 0022): one row per ticket, kind `visitor`, `free` or `paid`. */
export class StemsUses {
  constructor(private readonly db: D1) {}

  private async count(where: string, ...values: unknown[]): Promise<number> {
    const row = await this.db
      .prepare(`SELECT COUNT(*) AS n FROM stems_uses WHERE ${where}`)
      .bind(...values)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  private visitorCounts(device: string, network: string, now: number) {
    const pending = now - PENDING_MS;
    return Promise.all([
      this.count(
        `kind = 'visitor' AND device = ? AND ${used("?")}`,
        device,
        pending,
      ),
      this.count(
        `kind = 'visitor' AND network = ? AND created_at > ? AND ${used("?")}`,
        network,
        now - MONTH_MS,
        pending,
      ),
      this.count(
        `kind = 'visitor' AND created_at > ? AND ${started("?")}`,
        now - DAY_MS,
        pending,
      ),
      this.freePool(now),
    ]);
  }

  private freePool(now: number) {
    return this.count(
      `kind IN ('visitor', 'free') AND created_at > ? AND ${started("?")}`,
      now - MONTH_MS,
      now - PENDING_MS,
    );
  }

  private accountCounts(uid: string, now: number) {
    const pending = now - PENDING_MS;
    return Promise.all([
      this.count(
        `uid = ? AND created_at > ? AND ${started("?")}`,
        uid,
        now - DAY_MS,
        pending,
      ),
      this.count(`uid = ? AND kind = 'free' AND ${used("?")}`, uid, pending),
      this.freePool(now),
    ]);
  }

  async visitorQuote(
    device: string,
    network: string,
    now: number,
    limits: StemsLimits,
  ): Promise<StemsQuote> {
    const [mine, net, today, pool] = await this.visitorCounts(
      device,
      network,
      now,
    );
    const used = Math.max(mine, net);
    if (used >= limits.visitorFree) return { pay: "none", code: "stems_sign_in" };
    if (pool >= limits.monthlyAll) return { pay: "none", code: "stems_monthly" };
    if (today >= limits.visitorDaily) return { pay: "none", code: "stems_pool" };
    return {
      pay: "free",
      left: limits.visitorFree - used,
      of: limits.visitorFree,
      signedIn: false,
    };
  }

  async accountQuote(
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<StemsQuote> {
    const [today, free, pool] = await this.accountCounts(uid, now);
    if (today >= limits.perDay) return { pay: "none", code: "stems_daily" };
    if (free < limits.accountFree && pool < limits.monthlyAll)
      return {
        pay: "free",
        left: limits.accountFree - free,
        of: limits.accountFree,
        signedIn: true,
      };
    return {
      pay: "credits",
      priceMicro: limits.priceMicro,
      poolEmpty: free < limits.accountFree,
    };
  }

  /**
   * One free song for a signed-out browser, if every limit allows it, in one statement so two
   * requests can't both pass. Else why not.
   */
  async takeVisitor(
    nonce: string,
    device: string,
    network: string,
    now: number,
    limits: StemsLimits,
  ): Promise<"ok" | Exclude<StemsQuote, { pay: "free" | "credits" }>["code"]> {
    const pending = now - PENDING_MS;
    const took = await this.db
      .prepare(
        `INSERT INTO stems_uses (id, kind, device, network, created_at)
         SELECT ?1, 'visitor', ?2, ?3, ?4
         WHERE (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND device = ?2 AND ${used("?5")}) < ?6
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND network = ?3 AND created_at > ?7 AND ${used("?5")}) < ?6
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND created_at > ?8 AND ${started("?5")}) < ?9
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind IN ('visitor', 'free') AND created_at > ?7 AND ${started("?5")}) < ?10`,
      )
      .bind(
        nonce,
        device,
        network,
        now,
        pending,
        limits.visitorFree,
        now - MONTH_MS,
        now - DAY_MS,
        limits.visitorDaily,
        limits.monthlyAll,
      )
      .run();
    if (took.meta.changes === 1) return "ok";
    const quote = await this.visitorQuote(device, network, now, limits);
    return quote.pay === "none" ? quote.code : "stems_sign_in";
  }

  /** One of the account's free songs, if it has one left and the day and the free pool allow it. */
  async takeFree(
    nonce: string,
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<boolean> {
    const took = await this.db
      .prepare(
        `INSERT INTO stems_uses (id, kind, uid, created_at)
         SELECT ?1, 'free', ?2, ?3
         WHERE (SELECT COUNT(*) FROM stems_uses WHERE uid = ?2 AND created_at > ?4 AND ${started("?5")}) < ?6
           AND (SELECT COUNT(*) FROM stems_uses WHERE uid = ?2 AND kind = 'free' AND ${used("?5")}) < ?7
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind IN ('visitor', 'free') AND created_at > ?8 AND ${started("?5")}) < ?9`,
      )
      .bind(
        nonce,
        uid,
        now,
        now - DAY_MS,
        now - PENDING_MS,
        limits.perDay,
        limits.accountFree,
        now - MONTH_MS,
        limits.monthlyAll,
      )
      .run();
    return took.meta.changes === 1;
  }

  /** A paid song (its credit is already held), if the account's day allows it. */
  async takePaid(
    nonce: string,
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<boolean> {
    const took = await this.db
      .prepare(
        `INSERT INTO stems_uses (id, kind, uid, created_at)
         SELECT ?1, 'paid', ?2, ?3
         WHERE (SELECT COUNT(*) FROM stems_uses WHERE uid = ?2 AND created_at > ?4 AND ${started("?5")}) < ?6`,
      )
      .bind(nonce, uid, now, now - DAY_MS, now - PENDING_MS, limits.perDay)
      .run();
    return took.meta.changes === 1;
  }

  /**
   * The service's word on one ticket. The first report is the one kept; a repeat changes nothing.
   * Returns the row with the kept outcome (a paid song's hold is settled from it, on a repeat too, since
   * the ledger settles a hold once), or null for an unknown ticket.
   */
  async report(
    nonce: string,
    ok: boolean,
  ): Promise<{
    kind: string;
    uid: string | null;
    outcome: "ok" | "failed";
    first: boolean;
  } | null> {
    const done = await this.db
      .prepare(
        "UPDATE stems_uses SET outcome = ? WHERE id = ? AND outcome IS NULL",
      )
      .bind(ok ? "ok" : "failed", nonce)
      .run();
    const row = await this.db
      .prepare("SELECT kind, uid, outcome FROM stems_uses WHERE id = ?")
      .bind(nonce)
      .first<{ kind: string; uid: string | null; outcome: "ok" | "failed" }>();
    return row ? { ...row, first: done.meta.changes === 1 } : null;
  }
}

const text = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function hmac(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, text.encode(message)),
  );
}

const hex = (bytes: Uint8Array) =>
  [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * `<body>.<mac>`: the body is base64url JSON `{ v: 1, exp, nonce }` (exp in seconds), the mac
 * HMAC-SHA256 of the body text with the shared secret. It names nobody: the service only learns that
 * the app let this upload through. The nonce is the stems_uses row the service reports on.
 */
export async function stemsToken(
  secret: string,
  now: number,
  nonce: string = crypto.randomUUID(),
): Promise<{ token: string; expires: number }> {
  const expires = Math.floor(now / 1000) + TICKET_SECONDS;
  const body = b64url(
    text.encode(JSON.stringify({ v: 1, exp: expires, nonce })),
  );
  return { token: `${body}.${b64url(await hmac(secret, body))}`, expires };
}

/**
 * A browser's id or a network, stored only as a keyed hash: the table never holds an address. The
 * secret is the stems secret, so the hashes mean nothing outside this Worker.
 */
export async function stemsHash(
  secret: string,
  label: "device" | "network",
  value: string,
): Promise<string> {
  return hex(await hmac(secret, `${label}:${value}`)).slice(0, 32);
}

/** The app's random id for this browser, or null if it isn't one. */
export function deviceOf(value: unknown): string | null {
  return typeof value === "string" && /^[\w-]{16,64}$/.test(value)
    ? value
    : null;
}

/**
 * The network a visitor is on: an IPv4 address, or the /56 an IPv6 address is in (what a home is
 * usually given, so stepping through its 256 /64s doesn't start the count again).
 */
export function networkOf(address: string): string {
  if (!address.includes(":")) return address;
  const [head = "", tail = ""] = address.split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const groups = address.includes("::")
    ? [...front, ...Array(8 - front.length - back.length).fill("0"), ...back]
    : front;
  const head3 = groups
    .slice(0, 3)
    .map((g) => (parseInt(g || "0", 16) || 0).toString(16));
  const fourth = ((parseInt(groups[3] || "0", 16) || 0) & 0xff00).toString(16);
  return `${head3.join(":")}:${fourth}::/56`;
}

/** The service's report is signed: hex HMAC-SHA256 of the request body with the shared secret. */
export async function reportSignatureOk(
  secret: string,
  body: string,
  signature: string,
): Promise<boolean> {
  const want = hex(await hmac(secret, body));
  if (signature.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++)
    diff |= want.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
