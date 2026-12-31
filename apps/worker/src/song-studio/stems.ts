/**
 * Song Studio stems (docs/plans/song-studio.md). The Worker never sees the song: it hands out a
 * short-lived ticket, and the app posts the audio straight to the separation service, which checks
 * the ticket with the same secret (services/stems/app.py), keeps nothing, and reports back to
 * `POST /stems/settle` whether the song was separated.
 *
 * No paywall (Bryan, 21 December 2026): free for everyone, counted per UTC day. Signed out, 2 songs a
 * day per browser and per network (so clearing the browser's id doesn't start the count again); signed
 * in, 10 a day per account; and 50 a day for everyone together, so a burst of sign-ups can't run up the
 * GPU bill. Nothing is charged. The Worker decides when it gives the ticket; only the service's report
 * gives a try back, never the browser.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a ticket can start an upload. */
export const TICKET_SECONDS = 120;
/**
 * A ticket the service hasn't reported on counts as used for this long (an upload and a separation
 * take under 3 minutes). After it, a ticket never used, or one whose report was lost, is given back.
 */
export const PENDING_MS = 10 * 60 * 1000;
/**
 * How many tickets a person may take a day for each song they may separate. One never used, or whose song failed,
 * is given back to them but still counts for everyone, so without this one person could use up everyone's day.
 */
const TICKETS_PER_SONG = 2;
/** The ledger hold of a song paid for before 21 December 2026: `stems:<nonce>`. */
export const STEMS_HOLD_PREFIX = "stems:";

export interface StemsLimits {
  /** Songs a signed-out browser (and its network) may separate a UTC day. */
  visitorDaily: number;
  /** Songs an account may separate a UTC day. */
  accountDaily: number;
  /** Songs everyone together may start a UTC day, failed ones too: the most separating costs a day. */
  allDaily: number;
}

/** Whether this person can separate a song now, before they send it. */
export type StemsQuote =
  | { pay: "free"; left: number; of: number; signedIn: boolean }
  | {
      pay: "none";
      code: "stems_sign_in" | "stems_daily" | "stems_tries" | "stems_all";
    };

type D1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ meta: { changes: number } }>;
      first<T>(): Promise<T | null>;
    };
  };
};

/** The start of the UTC day `now` is in, in ms. */
export const dayStart = (now: number) => Math.floor(now / DAY_MS) * DAY_MS;

/** When the next UTC day starts, in words true everywhere: "tomorrow" is hours off outside UTC. */
export function untilNextDay(now: number): string {
  const hours = Math.ceil((dayStart(now) + DAY_MS - now) / (60 * 60 * 1000));
  return hours <= 1 ? "in an hour" : `in ${hours} hours`;
}

/**
 * A song that uses up a try: separated, or not reported yet and young enough to be running. The bind
 * parameter is the cut-off (now - PENDING_MS).
 */
const used = (cutoff: string) =>
  `(outcome = 'ok' OR (outcome IS NULL AND created_at > ${cutoff}))`;

/** The stems_uses table (migration 0022): one row per ticket, kind `visitor` or `free` (`paid` before 21 Dec). */
export class StemsUses {
  constructor(private readonly db: D1) {}

  private async count(where: string, ...values: unknown[]): Promise<number> {
    const row = await this.db
      .prepare(`SELECT COUNT(*) AS n FROM stems_uses WHERE ${where}`)
      .bind(...values)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  /**
   * Every ticket given today, whatever came of it. A song that fails over and over still counts here,
   * and so does everything if the service's reports ever stop arriving.
   */
  private everyone(now: number) {
    return this.count("created_at >= ?", dayStart(now));
  }

  async visitorQuote(
    device: string,
    network: string,
    now: number,
    limits: StemsLimits,
  ): Promise<StemsQuote> {
    const today = dayStart(now);
    const pending = now - PENDING_MS;
    const [mine, net, mineGiven, netGiven, all] = await Promise.all([
      this.count(
        `kind = 'visitor' AND device = ? AND created_at >= ? AND ${used("?")}`,
        device,
        today,
        pending,
      ),
      this.count(
        `kind = 'visitor' AND network = ? AND created_at >= ? AND ${used("?")}`,
        network,
        today,
        pending,
      ),
      this.count(
        "kind = 'visitor' AND device = ? AND created_at >= ?",
        device,
        today,
      ),
      this.count(
        "kind = 'visitor' AND network = ? AND created_at >= ?",
        network,
        today,
      ),
      this.everyone(now),
    ]);
    const taken = Math.max(mine, net);
    if (taken >= limits.visitorDaily)
      return { pay: "none", code: "stems_sign_in" };
    const tickets =
      limits.visitorDaily * TICKETS_PER_SONG - Math.max(mineGiven, netGiven);
    if (tickets <= 0) return { pay: "none", code: "stems_tries" };
    if (all >= limits.allDaily) return { pay: "none", code: "stems_all" };
    return {
      pay: "free",
      left: Math.min(limits.visitorDaily - taken, tickets),
      of: limits.visitorDaily,
      signedIn: false,
    };
  }

  async accountQuote(
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<StemsQuote> {
    const [mine, given, all] = await Promise.all([
      this.count(
        `uid = ? AND created_at >= ? AND ${used("?")}`,
        uid,
        dayStart(now),
        now - PENDING_MS,
      ),
      this.count("uid = ? AND created_at >= ?", uid, dayStart(now)),
      this.everyone(now),
    ]);
    if (mine >= limits.accountDaily)
      return { pay: "none", code: "stems_daily" };
    const tickets = limits.accountDaily * TICKETS_PER_SONG - given;
    if (tickets <= 0) return { pay: "none", code: "stems_tries" };
    if (all >= limits.allDaily) return { pay: "none", code: "stems_all" };
    return {
      pay: "free",
      left: Math.min(limits.accountDaily - mine, tickets),
      of: limits.accountDaily,
      signedIn: true,
    };
  }

  /**
   * One song for a signed-out browser, if every limit allows it, in one statement so two requests
   * can't both pass. Else why not.
   */
  async takeVisitor(
    nonce: string,
    device: string,
    network: string,
    now: number,
    limits: StemsLimits,
  ): Promise<"ok" | Extract<StemsQuote, { pay: "none" }>["code"]> {
    const took = await this.db
      .prepare(
        `INSERT INTO stems_uses (id, kind, device, network, created_at)
         SELECT ?1, 'visitor', ?2, ?3, ?4
         WHERE (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND device = ?2 AND created_at >= ?5 AND ${used("?6")}) < ?7
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND network = ?3 AND created_at >= ?5 AND ${used("?6")}) < ?7
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND device = ?2 AND created_at >= ?5) < ?9
           AND (SELECT COUNT(*) FROM stems_uses WHERE kind = 'visitor' AND network = ?3 AND created_at >= ?5) < ?9
           AND (SELECT COUNT(*) FROM stems_uses WHERE created_at >= ?5) < ?8`,
      )
      .bind(
        nonce,
        device,
        network,
        now,
        dayStart(now),
        now - PENDING_MS,
        limits.visitorDaily,
        limits.allDaily,
        limits.visitorDaily * TICKETS_PER_SONG,
      )
      .run();
    if (took.meta.changes === 1) return "ok";
    const quote = await this.visitorQuote(device, network, now, limits);
    return quote.pay === "none" ? quote.code : "stems_sign_in";
  }

  /** One of the account's songs for today, if it has one left and everyone's day allows it. Else why not. */
  async takeAccount(
    nonce: string,
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<"ok" | Extract<StemsQuote, { pay: "none" }>["code"]> {
    const took = await this.db
      .prepare(
        `INSERT INTO stems_uses (id, kind, uid, created_at)
         SELECT ?1, 'free', ?2, ?3
         WHERE (SELECT COUNT(*) FROM stems_uses WHERE uid = ?2 AND created_at >= ?4 AND ${used("?5")}) < ?6
           AND (SELECT COUNT(*) FROM stems_uses WHERE uid = ?2 AND created_at >= ?4) < ?8
           AND (SELECT COUNT(*) FROM stems_uses WHERE created_at >= ?4) < ?7`,
      )
      .bind(
        nonce,
        uid,
        now,
        dayStart(now),
        now - PENDING_MS,
        limits.accountDaily,
        limits.allDaily,
        limits.accountDaily * TICKETS_PER_SONG,
      )
      .run();
    if (took.meta.changes === 1) return "ok";
    const quote = await this.accountQuote(uid, now, limits);
    return quote.pay === "none" ? quote.code : "stems_daily";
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
  // A ticket for something else than sending a recording says so in `use` (notes.ts, notesAgainToken).
  other: { seconds: number; use?: string } = { seconds: TICKET_SECONDS },
): Promise<{ token: string; expires: number }> {
  const expires = Math.floor(now / 1000) + other.seconds;
  const body = b64url(
    text.encode(JSON.stringify({ v: 1, exp: expires, nonce, use: other.use })),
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
