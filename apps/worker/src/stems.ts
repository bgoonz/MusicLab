/**
 * Song Studio stems (docs/plans/song-studio.md). The Worker never sees the song: it hands a signed-in
 * person a short-lived ticket, and the app posts the audio straight to the separation service, which
 * checks the ticket with the same secret (services/stems/app.py) and keeps nothing.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * DAY_MS;
/** How long a ticket can start an upload. */
export const TICKET_SECONDS = 120;

export interface StemsLimits {
  /** Tickets one account may take in 24 hours. */
  perDay: number;
  /** Tickets everyone together may take in 30 days: the cap on what the service can cost. */
  monthlyAll: number;
}

type D1 = {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ meta: { changes: number } }>;
      first<T>(): Promise<T | null>;
    };
  };
};

/** The stems_tickets table (migration 0021). */
export class StemsTickets {
  constructor(private readonly db: D1) {}

  /** Takes one ticket for `uid` if both limits allow it, in one statement so two requests can't both pass. */
  async take(
    uid: string,
    now: number,
    limits: StemsLimits,
  ): Promise<"ok" | "daily" | "monthly"> {
    await this.db
      .prepare("DELETE FROM stems_tickets WHERE created_at <= ?")
      .bind(now - MONTH_MS)
      .run();
    const took = await this.db
      .prepare(
        `INSERT INTO stems_tickets (uid, created_at)
         SELECT ?, ?
         WHERE (SELECT COUNT(*) FROM stems_tickets WHERE uid = ? AND created_at > ?) < ?
           AND (SELECT COUNT(*) FROM stems_tickets WHERE created_at > ?) < ?`,
      )
      .bind(
        uid,
        now,
        uid,
        now - DAY_MS,
        limits.perDay,
        now - MONTH_MS,
        limits.monthlyAll,
      )
      .run();
    if (took.meta.changes === 1) return "ok";
    const mine = await this.db
      .prepare(
        "SELECT COUNT(*) AS n FROM stems_tickets WHERE uid = ? AND created_at > ?",
      )
      .bind(uid, now - DAY_MS)
      .first<{ n: number }>();
    return (mine?.n ?? 0) >= limits.perDay ? "daily" : "monthly";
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

/**
 * `<body>.<mac>`: the body is base64url JSON `{ v: 1, exp, nonce }` (exp in seconds), the mac
 * HMAC-SHA256 of the body text with the shared secret. It names nobody: the service only learns that
 * the app let this upload through.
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
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, text.encode(body)),
  );
  return { token: `${body}.${b64url(mac)}`, expires };
}
